import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Relatório de Prêmio Emitido por revenda + responsável + período.
// Colunas: Cliente, Seguradora, Ramo, Parcelamento, Prêmio Líquido, Prêmio Total,
// Comissão Trabalhada, Comissão a Receber (Revenda 30%), Data Emissão, Data Vigência, Status.
// Totais: Prêmio Líquido, Prêmio Total, Comissão Trabalhada e Comissão a Receber (Revenda 30%).
// Comissão Trabalhada = Prêmio Líquido x Taxa (fonte única de verdade: commissionCalc.js).
// Comissão a Receber (Revenda) = 30% da Comissão Trabalhada.
const fmt = (n) => (Number(n) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const csvCell = (c) => `"${String(c ?? '').replace(/"/g, '""')}"`;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await req.json().catch(() => ({}));
    const args = payload?.args || {};
    const resellerId = args.reseller_id || '6a55187034d628fa412d86f5';
    const salespersonName = args.salesperson_name || 'Luciane';
    const dateFrom = args.date_from || '2026-01-01';
    const dateTo = args.date_to || '2026-10-15';

    const scopeMode = args.scope_mode || 'and';
    const dateFilter = { start_date: { $gte: dateFrom, $lte: dateTo } };
    let query;
    if (salespersonName && scopeMode === 'or') {
      query = { ...dateFilter, $or: [ { reseller_id: resellerId }, { salesperson_name: { $regex: salespersonName, $options: 'i' } } ] };
    } else if (salespersonName) {
      query = { ...dateFilter, reseller_id: resellerId, salesperson_name: { $regex: salespersonName, $options: 'i' } };
    } else {
      query = { ...dateFilter, reseller_id: resellerId };
    }

    const policies = [];
    let cursor;
    do {
      const page = await base44.asServiceRole.entities.Policy.filter(query, { sort: '-start_date', limit: 500, cursor });
      policies.push(...(page.items || []));
      cursor = page.next_cursor;
    } while (cursor && page.has_more);

    // Vínculo com Cotação para parcelamento e comissão trabalhada informada.
    const quoteIds = [...new Set(policies.map((p) => p.quote_id).filter(Boolean))];
    const quoteMap = {};
    if (quoteIds.length) {
      for (let i = 0; i < quoteIds.length; i += 100) {
        const batch = quoteIds.slice(i, i + 100);
        const qp = await base44.asServiceRole.entities.Quote.filter({ id: { $in: batch } }, { limit: 500 });
        for (const q of qp.items || []) quoteMap[q.id] = q;
      }
    }

    const rows = policies.map((p) => {
      const q = p.quote_id ? quoteMap[p.quote_id] : null;
      const netPremium = Number(p.net_premium ?? q?.net_premium ?? 0);
      const totalPremium = Number(p.premium ?? q?.total_premium ?? 0);
      const workedCommission = q?.worked_commission != null
        ? Number(q.worked_commission)
        : Number(p.commission_value ?? netPremium * ((p.commission_rate || 0) / 100));
      const toReceive = round2(workedCommission * 0.30);
      const parcelamento = q?.installments_count ? `${q.installments_count}x` : '—';
      return {
        client_name: p.client_name || '—',
        insurer: p.insurer || '—',
        insurance_line: p.insurance_line || '—',
        parcelamento,
        net_premium: netPremium,
        total_premium: totalPremium,
        worked_commission: round2(workedCommission),
        to_receive: toReceive,
        start_date: p.start_date || '—',
        end_date: p.end_date || '—',
        status: p.status || '—',
      };
    });

    const totals = {
      rows: rows.length,
      total_net_premium: round2(rows.reduce((s, r) => s + r.net_premium, 0)),
      total_premium: round2(rows.reduce((s, r) => s + r.total_premium, 0)),
      total_worked_commission: round2(rows.reduce((s, r) => s + r.worked_commission, 0)),
      total_to_receive: round2(rows.reduce((s, r) => s + r.to_receive, 0)),
    };

    const header = [
      'Cliente', 'Seguradora', 'Ramo', 'Parcelamento',
      'Prêmio Líquido', 'Prêmio Total',
      'Comissão Trabalhada', 'Comissão a Receber (Revenda 30%)',
      'Data Emissão', 'Data Vigência', 'Status',
    ];
    const lines = [header.map(csvCell).join(';')];
    for (const r of rows) {
      lines.push([
        r.client_name, r.insurer, r.insurance_line, r.parcelamento,
        fmt(r.net_premium), fmt(r.total_premium),
        fmt(r.worked_commission), fmt(r.to_receive),
        r.start_date, r.end_date, r.status,
      ].map(csvCell).join(';'));
    }
    lines.push('');
    lines.push([
      `TOTAIS (${totals.rows} emissões)`, '', '', '',
      fmt(totals.total_net_premium), fmt(totals.total_premium),
      fmt(totals.total_worked_commission), fmt(totals.total_to_receive),
      '', '', '',
    ].map(csvCell).join(';'));
    const csv = '\uFEFF' + lines.join('\r\n');

    const scopeLabel = scopeMode === 'or' ? 'vinculados' : 'filtro';
    const file = new File([csv], `relatorio_premio_emitido_IRRIGA_MISSOES_Luciane_${scopeLabel}.csv`, { type: 'text/csv;charset=utf-8' });
    const up = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
    const fileUri = up.file_uri || up.file_url;
    const signed = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 3600 });

    return Response.json({
      success: true,
      signed_url: signed.signed_url,
      file_uri: fileUri,
      row_count: rows.length,
      totals,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}