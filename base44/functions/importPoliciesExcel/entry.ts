import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const RAMO_NORMALIZATION_MAP = {
  'PIVÔ': 'EQUIPAMENTO',
  'PIVO': 'EQUIPAMENTO',
  '03 PIVÔS': 'EQUIPAMENTO',
  '03 PIVOS': 'EQUIPAMENTO',
  'INDIVIDUAL': 'AUTO',
  'AUTO INDIVIDUAL': 'AUTO',
  'MULTI RISCO': 'MULTIRISCO RURAL',
  'FROTA': 'FROTA',
};

function normalizeRamo(rawLine) {
  if (!rawLine) return 'Não informado';
  const key = rawLine.trim().toUpperCase();
  return RAMO_NORMALIZATION_MAP[key] || key;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'master' && user.role !== 'backoffice') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { file_url } = await req.json();
    if (!file_url) return Response.json({ error: 'file_url é obrigatório' }, { status: 400 });

    const schema = {
      type: 'object',
      properties: {
        start_date: { type: 'string', description: 'Início da Vigência' },
        client_name: { type: 'string', description: 'Segurado' },
        cpf_cnpj: { type: 'string', description: 'CPF/CNPJ' },
        insurance_line: { type: 'string', description: 'Ramo' },
        insurer: { type: 'string', description: 'Seguradora' },
        premium: { type: 'number', description: 'Prêmio Fechado' },
        commission_rate: { type: 'number', description: 'Comissão' },
        status: { type: 'string', description: 'Status' },
        salesperson_name: { type: 'string', description: 'Vendedor' },
      },
    };

    const extraction = await base44.asServiceRole.integrations.Core.ExtractDataFromUploadedFile({ file_url, json_schema: schema });
    if (extraction.status !== 'success') {
      return Response.json({ error: extraction.details || 'Falha ao ler o arquivo' }, { status: 400 });
    }

    const records = (Array.isArray(extraction.output) ? extraction.output : []).filter(r => r.client_name || r.cpf_cnpj);
    let imported = 0;
    let failed = 0;

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      if (!row.client_name && !row.cpf_cnpj) continue;
      try {
        let clientId = null;
        if (row.cpf_cnpj) {
          const existingClients = await base44.asServiceRole.entities.Client.filter({ cpf_cnpj: row.cpf_cnpj });
          if (existingClients.length > 0) {
            clientId = existingClients[0].id;
          } else {
            const isPJ = row.cpf_cnpj.replace(/\D/g, '').length > 11;
            const newClient = await base44.asServiceRole.entities.Client.create({
              name: row.client_name || 'Cliente sem nome',
              cpf_cnpj: row.cpf_cnpj,
              type: isPJ ? 'PJ' : 'PF',
              lead_status: 'client',
            });
            clientId = newClient.id;
          }
        }

        const rawRate = Number(row.commission_rate) || 0;
        const commissionRate = rawRate <= 1 ? rawRate * 100 : rawRate;
        const netPremium = Number(row.premium) || 0;
        const statusUpper = (row.status || '').toUpperCase();
        const status = ['EMITIDO', 'TRANSMITIDO'].includes(statusUpper) ? 'active' : 'pending';

        await base44.asServiceRole.entities.Policy.create({
          policy_number: `LEG-${Date.now().toString().slice(-8)}-${i}`,
          insurer: row.insurer || 'Não informado',
          insurance_line: normalizeRamo(row.insurance_line),
          premium: netPremium,
          net_premium: netPremium,
          start_date: row.start_date || '',
          client_id: clientId || 'sem-cliente',
          client_name: row.client_name || '',
          salesperson_name: row.salesperson_name || '',
          status,
          commission_rate: commissionRate,
          commission_value: Number((netPremium * commissionRate / 100).toFixed(2)),
        });
        imported++;
      } catch (e) {
        failed++;
      }
    }

    return Response.json({ imported, failed, total: records.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});