import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Relatório de emissões alinhado à página Fechamentos.
// Combina: cotações efetivadas (Quote status=negocio_efetivado) + apólices (Policy),
// aplica o mesmo filtro de produção (cancelamento sem pagamento não conta) e usa a
// mesma data-base do período: início de vigência (start_date) para apólices importadas
// via Excel (prefixos FCH-/LEG-) e data de efetivação para cotações.
// Escopo: revenda X e/ou vendedor Y (scope_mode 'or' = tudo vinculado a eles).
const fmt = (n) => (Number(n) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const csvCell = (c) => `"${String(c ?? '').replace(/"/g, '""')}"`;
const sliceDate = (iso) => (iso ? String(iso).slice(0, 10) : '');
const fmtBR = (iso) => {
  const s = sliceDate(iso);
  if (!s) return '—';
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
};

// Filtro de produção (port de src/lib/productionEligibility.js):
// cancelamento sem parcela paga não é produção.
function buildProductionFilter(movements = [], policies = []) {
  const cancellationTypes = new Set(['cancelamento_solicitado', 'cancelamento_por_inadimplencia']);
  const orderKey = (m) => `${m.record_date || ''}|${m.created_date || ''}|${m.id || ''}`;
  const latest = new Map();
  const remember = (key, movement) => {
    if (key && movement && (!latest.has(key) || orderKey(movement) > orderKey(latest.get(key)))) {
      latest.set(key, movement);
    }
  };
  for (const movement of movements) {
    if (movement.is_canceled || (!cancellationTypes.has(movement.type) && movement.type !== 'reativacao')) continue;
    remember(movement.policy_id, movement);
    if (movement.quote_id) remember(`quote-${movement.quote_id}`, movement);
  }
  for (const policy of policies) {
    if (!policy.quote_id) continue;
    const quoteKey = `quote-${policy.quote_id}`;
    remember(quoteKey, latest.get(policy.id));
    remember(policy.id, latest.get(quoteKey));
  }
  return (record) => {
    const candidates = [latest.get(record.id), latest.get(`quote-${record.quote_id || record.id}`)].filter(Boolean);
    const movement = candidates.sort((a, b) => orderKey(b).localeCompare(orderKey(a)))[0];
    if (!movement || !cancellationTypes.has(movement.type)) return true;
    const paid = movement.cancel_paid_installments;
    return !(paid !== null && paid !== undefined && paid !== '' && Number(paid) === 0);
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Relatório consolidado de produção e comissão de toda a equipe: somente gestão.
    // Vendedores, revendas e prepostos nunca recebem produção de colegas por aqui.
    if (!['master', 'admin', 'backoffice'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const args = payload?.args || {};
    const resellerId = args.reseller_id || '6a55187034d628fa412d86f5';
    const salespersonName = args.salesperson_name || 'Luciane';
    const dateFrom = args.date_from || '2026-01-01';
    const dateTo = args.date_to || '2026-10-15';
    const scopeMode = args.scope_mode || 'or';

    const spRe = salespersonName ? new RegExp(salespersonName, 'i') : null;
    const matchScope = (rec) => {
      const resellerMatch = rec.reseller_id === resellerId;
      const spMatch = spRe ? spRe.test(rec.salesperson_name || rec.salesperson_email || '') : false;
      if (scopeMode === 'or') return resellerMatch || spMatch;
      if (!salespersonName) return resellerMatch;
      return resellerMatch && spMatch;
    };
    const inRange = (iso) => {
      const s = sliceDate(iso);
      if (!s) return false;
      return s >= dateFrom && s <= dateTo;
    };

    // Mesmas cargas e limites da página Fechamentos.
    const [quotes, policies, movements, resellers] = await Promise.all([
      base44.asServiceRole.entities.Quote.filter({ status: 'negocio_efetivado' }, '-updated_date', 500),
      base44.asServiceRole.entities.Policy.list('-start_date', 1000),
      base44.asServiceRole.entities.PolicyMovement.list('-created_date', 3000),
      base44.asServiceRole.entities.Reseller.list('-created_date', 500),
    ]);
    const resellerMap = {};
    (resellers || []).forEach((r) => { resellerMap[r.id] = r.name; });

    const countsAsProduction = buildProductionFilter(movements || [], policies || []);

    const rows = [];

    // Apólices como fechamentos (importadas via Excel usam vigência como data-base).
    for (const p of (policies || [])) {
      if (!matchScope(p) || !countsAsProduction(p)) continue;
      const isImportedExcel = /^FCH-|^LEG-/i.test(p.policy_number || '');
      const base = isImportedExcel ? (p.start_date || p.created_date) : p.created_date;
      if (!inRange(base)) continue;
      const net = Number(p.net_premium || p.premium || 0);
      const total = Number(p.premium || p.net_premium || 0);
      const worked = Number(p.commission_value ?? net * ((p.commission_rate || 0) / 100));
      rows.push({
        process_number: p.policy_number || '—',
        client_name: p.client_name || '—',
        insurer: p.insurer || '—',
        type: p.insurance_line || '—',
        salesperson_name: p.salesperson_name || '—',
        reseller_name: resellerMap[p.reseller_id] || '—',
        net_premium: net,
        total_premium: total,
        installments: '—',
        data_fechamento: base,
        vigencia_inicio: p.start_date || '',
        origem: 'Apólice importada',
        worked_commission: round2(worked),
        to_receive: round2(worked * 0.30),
      });
    }

    // Cotações efetivadas como fechamentos.
    for (const q of (quotes || [])) {
      if (!matchScope(q) || !countsAsProduction(q)) continue;
      const base = q.effectuated_at || q.closing_coverage_start || q.updated_date;
      if (!inRange(base)) continue;
      const net = Number(q.net_premium || q.premium_estimate || 0);
      const total = Number(q.total_premium || q.net_premium || 0);
      const rate = Number(q.commission_rate_worked || 0);
      const worked = q.worked_commission != null ? Number(q.worked_commission) : net * (rate / 100);
      rows.push({
        process_number: q.process_number || '—',
        client_name: q.client_name || '—',
        insurer: q.closed_insurer || q.insurer || '—',
        type: q.type || '—',
        salesperson_name: q.salesperson_name || '—',
        reseller_name: resellerMap[q.reseller_id] || '—',
        net_premium: net,
        total_premium: total,
        installments: q.installments_count ? `${q.installments_count}x` : '—',
        data_fechamento: base,
        vigencia_inicio: q.closing_coverage_start || '',
        origem: 'Cotação efetivada',
        worked_commission: round2(worked),
        to_receive: round2(worked * 0.30),
      });
    }

    const totals = {
      rows: rows.length,
      total_net_premium: round2(rows.reduce((s, r) => s + r.net_premium, 0)),
      total_premium: round2(rows.reduce((s, r) => s + r.total_premium, 0)),
      total_worked_commission: round2(rows.reduce((s, r) => s + r.worked_commission, 0)),
      total_to_receive: round2(rows.reduce((s, r) => s + r.to_receive, 0)),
    };

    const header = [
      'Processo', 'Cliente', 'Seguradora', 'Ramo', 'Vendedor', 'Revenda',
      'Prêmio Líquido', 'Prêmio Total', 'Parcelas',
      'Data Fechamento', 'Vigência Início', 'Origem',
      'Comissão Trabalhada', 'Comissão a Receber (Revenda 30%)',
    ];
    const lines = [header.map(csvCell).join(';')];
    for (const r of rows) {
      lines.push([
        r.process_number, r.client_name, r.insurer, r.type, r.salesperson_name, r.reseller_name,
        fmt(r.net_premium), fmt(r.total_premium), r.installments,
        fmtBR(r.data_fechamento), fmtBR(r.vigencia_inicio), r.origem,
        fmt(r.worked_commission), fmt(r.to_receive),
      ].map(csvCell).join(';'));
    }
    lines.push('');
    lines.push([
      `TOTAIS (${totals.rows} emissões)`, '', '', '', '', '',
      fmt(totals.total_net_premium), fmt(totals.total_premium), '', '', '', '',
      fmt(totals.total_worked_commission), fmt(totals.total_to_receive),
    ].map(csvCell).join(';'));
    const csv = '\uFEFF' + lines.join('\r\n');

    const scopeLabel = scopeMode === 'or' ? 'vinculados' : 'filtro';
    const file = new File([csv], `relatorio_emissoes_IRRIGA_MISSOES_Luciane_${scopeLabel}.csv`, { type: 'text/csv;charset=utf-8' });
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