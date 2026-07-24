import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import * as XLSX from 'npm:xlsx@0.18.5';

const RAMO_MAP = {
  'PIVÔ': 'EQUIPAMENTO', 'PIVO': 'EQUIPAMENTO', '03 PIVÔS': 'EQUIPAMENTO', '03 PIVOS': 'EQUIPAMENTO',
  'INDIVIDUAL': 'AUTO', 'AUTO INDIVIDUAL': 'AUTO', 'MULTI RISCO': 'MULTIRISCO RURAL', 'FROTA': 'FROTA',
};

// Mapa fixo de aba -> nome da revenda já cadastrada no sistema (evita duplicidade por variação de grafia)
const SHEET_TO_RESELLER_NAME = {
  'Venda Interna': 'Venda Interna',
  'Irriga Missões': 'IRRIGAMISSÕES',
  'Ativa Agro': 'Ativa Agro',
  'MS Irrigação': 'MS Irrigação - DOURADOS MS',
  'Erica R. de Oliveira': 'Erica R. de Oliveira',
  'Irricampo': 'Irricampo Equipamentos Agricolas e Irrigacao LTDA',
};

function stripAccents(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
function normHeader(s) {
  return stripAccents(s).toLowerCase().trim();
}
function normName(s) {
  return stripAccents(s).toLowerCase().trim();
}
function normalizeRamo(raw) {
  if (!raw) return 'Não informado';
  const key = String(raw).trim().toUpperCase();
  return RAMO_MAP[key] || key;
}
function toIsoDate(v) {
  if (!v) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(s);
  return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}
function addOneYear(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return '';
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'master') return Response.json({ error: 'Apenas o Master pode importar fechamentos.' }, { status: 403 });

    const { file_url, dry_run } = await req.json();
    if (!file_url) return Response.json({ error: 'file_url é obrigatório' }, { status: 400 });

    const svc = base44.asServiceRole;

    const fileRes = await fetch(file_url);
    if (!fileRes.ok) return Response.json({ error: 'Não foi possível baixar o arquivo.' }, { status: 400 });
    const buf = await fileRes.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: true });

    const [resellers, vendedores, existingClients] = await Promise.all([
      svc.entities.Reseller.list('name', 200),
      svc.entities.User.filter({ role: 'vendedor' }),
      svc.entities.Client.list('name', 2000),
    ]);

    const clientByDoc = new Map();
    for (const c of existingClients) {
      if (c.cpf_cnpj) clientByDoc.set(c.cpf_cnpj.trim(), c);
    }

    function findVendor(rawName) {
      const target = normName(rawName);
      if (!target) return null;
      for (const v of vendedores) {
        const candidates = [v.nickname, v.display_name, v.full_name].filter(Boolean).map(normName);
        for (const c of candidates) {
          const firstWord = c.split(' ')[0];
          if (c === target || firstWord === target) return v;
        }
      }
      return null;
    }

    async function findOrCreateReseller(sheetName, headerLabel) {
      const mappedName = SHEET_TO_RESELLER_NAME[sheetName];
      if (mappedName) {
        const found = resellers.find(r => normName(r.name) === normName(mappedName));
        if (found) return found;
      }
      const found2 = resellers.find(r => normName(r.name) === normName(sheetName));
      if (found2) return found2;
      // cria nova revenda a partir do nome da aba/rótulo
      const cleanLabel = stripAccents(headerLabel || sheetName).replace(/^[|\s]+/, '').trim();
      const stateMatch = cleanLabel.match(/\/\s*([A-Z]{2})\s*$/i);
      const created = await svc.entities.Reseller.create({
        name: sheetName,
        cnpj: '',
        state: stateMatch ? stateMatch[1].toUpperCase() : '',
        status: 'active',
      });
      resellers.push(created);
      return created;
    }

    // 1) Parsear todas as abas e montar os registros novos antes de apagar qualquer dado existente
    const newPolicies = [];
    const clientsToCreate = new Map(); // cpf_cnpj -> {name, type}

    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      const arr = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
      if (arr.length < 3) continue; // sem linha de título + cabeçalho + pelo menos 1 dado

      const headerLabel = arr[0]?.[1] || '';
      const fieldRow = arr[1] || [];
      const idx = {};
      fieldRow.forEach((h, j) => {
        const key = normHeader(h);
        if (key.includes('inicio') && key.includes('vigencia')) idx.start_date = j;
        else if (key === 'segurado') idx.client_name = j;
        else if (key.includes('cpf')) idx.cpf_cnpj = j;
        else if (key === 'ramo') idx.ramo = j;
        else if (key === 'seguradora') idx.insurer = j;
        else if (key.includes('liquido')) idx.net_premium = j;
        else if (key.includes('premio') && (key.includes('fechado') || key.includes('total'))) idx.total_premium = j;
        else if (idx.total_premium === undefined && key.trim() === 'total') idx.total_premium = j;
        else if (key.includes('comissao')) idx.commission_rate = j;
        else if (key === 'status') idx.status = j;
        else if (key === 'vendedor') idx.salesperson_name = j;
      });

      const dataRows = arr.slice(2).filter(r => r[idx.client_name]);
      if (dataRows.length === 0) continue;

      const reseller = await findOrCreateReseller(sheetName, headerLabel);

      for (const row of dataRows) {
        const clientName = String(row[idx.client_name] || '').trim();
        if (!clientName) continue;
        const cpfCnpj = idx.cpf_cnpj !== undefined ? String(row[idx.cpf_cnpj] || '').trim() : '';
        const netPremium = Number(row[idx.net_premium]) || 0;
        const totalPremium = idx.total_premium !== undefined ? (Number(row[idx.total_premium]) || 0) : netPremium;
        const finalNet = netPremium || totalPremium;
        const rawRate = Number(row[idx.commission_rate]) || 0;
        const commissionRate = Math.round((rawRate <= 1 ? rawRate * 100 : rawRate) * 100) / 100;
        const statusUpper = String(row[idx.status] || '').toUpperCase();
        const policyStatus = ['EMITIDO', 'TRANSMITIDO'].includes(statusUpper) ? 'active' : 'pending';
        const salespersonRaw = idx.salesperson_name !== undefined ? String(row[idx.salesperson_name] || '').trim() : '';
        const vendorUser = findVendor(salespersonRaw);

        if (cpfCnpj && !clientByDoc.has(cpfCnpj) && !clientsToCreate.has(cpfCnpj)) {
          const isPJ = cpfCnpj.replace(/\D/g, '').length > 11;
          clientsToCreate.set(cpfCnpj, { name: clientName, cpf_cnpj: cpfCnpj, type: isPJ ? 'PJ' : 'PF', lead_status: 'client' });
        }

        const startDate = toIsoDate(row[idx.start_date]);
        newPolicies.push({
          insurer: (row[idx.insurer] || 'Não informado').toString().trim(),
          insurance_line: normalizeRamo(row[idx.ramo]),
          premium: totalPremium,
          net_premium: finalNet,
          start_date: startDate,
          end_date: addOneYear(startDate),
          client_name: clientName,
          cpf_cnpj: cpfCnpj,
          reseller_id: reseller.id,
          salesperson_email: vendorUser ? vendorUser.email : '',
          salesperson_name: vendorUser ? (vendorUser.nickname || vendorUser.display_name || vendorUser.full_name) : (salespersonRaw || ''),
          status: policyStatus,
          commission_rate: commissionRate,
          commission_value: Number((finalNet * commissionRate / 100).toFixed(2)),
        });
      }
    }

    if (newPolicies.length === 0) {
      return Response.json({ error: 'Nenhum fechamento válido foi encontrado na planilha.' }, { status: 400 });
    }

    if (dry_run) {
      return Response.json({ dry_run: true, count: newPolicies.length, sample: newPolicies.slice(0, 15) });
    }

    // 2) Cria clientes novos necessários
    if (clientsToCreate.size > 0) {
      const created = await svc.entities.Client.bulkCreate(Array.from(clientsToCreate.values()));
      for (const c of created) {
        if (c.cpf_cnpj) clientByDoc.set(c.cpf_cnpj.trim(), c);
      }
    }

    // 3) Apaga todos os fechamentos importados anteriormente (prefixos de importação em lote)
    const allPolicies = await svc.entities.Policy.list('-created_date', 2000);
    const toDelete = allPolicies.filter(p => p.policy_number?.startsWith('LEG-') || p.policy_number?.startsWith('FCH-') || p.policy_number?.startsWith('HIST-'));
    const toDeleteIds = new Set(toDelete.map(p => p.id));
    const chunkSize = 20;
    for (let i = 0; i < toDelete.length; i += chunkSize) {
      const chunk = toDelete.slice(i, i + chunkSize);
      await Promise.all(chunk.map(p => svc.entities.Policy.delete(p.id)));
    }

    // 3b) Apaga renovações vinculadas às apólices removidas, para evitar registros órfãos
    if (toDeleteIds.size > 0) {
      const allRenewals = await svc.entities.Renewal.list('-created_date', 2000);
      const renewalsToDelete = allRenewals.filter(r => toDeleteIds.has(r.policy_id));
      for (let i = 0; i < renewalsToDelete.length; i += chunkSize) {
        const chunk = renewalsToDelete.slice(i, i + chunkSize);
        await Promise.all(chunk.map(r => svc.entities.Renewal.delete(r.id)));
      }
    }

    // 4) Cria os novos fechamentos com número único e vínculo de cliente
    const finalRecords = newPolicies.map((p, i) => {
      const client = p.cpf_cnpj ? clientByDoc.get(p.cpf_cnpj) : null;
      const { cpf_cnpj, ...rest } = p;
      return {
        ...rest,
        policy_number: `FCH-${Date.now().toString().slice(-8)}-${i}`,
        client_id: client ? client.id : 'sem-cliente',
      };
    });

    let imported = 0;
    const createdPolicies = [];
    for (let i = 0; i < finalRecords.length; i += 100) {
      const chunk = finalRecords.slice(i, i + 100);
      const created = await svc.entities.Policy.bulkCreate(chunk);
      createdPolicies.push(...created);
      imported += chunk.length;
    }

    // 5) Cria os controles de renovação com base na data de vigência + 1 ano, atribuídos ao vendedor do fechamento
    const today = new Date();
    const renewalRecords = createdPolicies
      .filter(p => p.end_date)
      .map(p => {
        const daysToExpiry = Math.ceil((new Date(p.end_date) - today) / (1000 * 60 * 60 * 24));
        let priority = 'low';
        if (daysToExpiry <= 7) priority = 'critical';
        else if (daysToExpiry <= 30) priority = 'high';
        else if (daysToExpiry <= 60) priority = 'medium';
        return {
          policy_id: p.id,
          policy_number: p.policy_number,
          client_name: p.client_name,
          insurer: p.insurer,
          insurance_line: p.insurance_line,
          premium: p.premium || 0,
          expiry_date: p.end_date,
          days_to_expiry: daysToExpiry,
          priority,
          status: 'pending',
          responsible_email: p.salesperson_email || '',
          reseller_id: p.reseller_id || '',
        };
      });

    let renewalsCreated = 0;
    for (let i = 0; i < renewalRecords.length; i += 100) {
      const chunk = renewalRecords.slice(i, i + 100);
      await svc.entities.Renewal.bulkCreate(chunk);
      renewalsCreated += chunk.length;
    }

    return Response.json({ imported, deleted: toDelete.length, clientsCreated: clientsToCreate.size, renewalsCreated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});