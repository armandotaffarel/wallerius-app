import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Alerta semanal de metas: na metade do mês (a partir do dia 15), avalia as
// metas mensais ativas dos vendedores (Goal.level=salesperson, type=monthly).
// Para quem está abaixo de 50% do previsto, cria um SalesAlert personalizado
// incentivando a revisão com o Training Advisor. Dedup por dedup_key impede
// repetir o mesmo alerta no mesmo mês.
//
// Auth: workflow (rodando como admin/master) — sem segredo compartilhado.
// dry_run=true: avalia sem criar alertas (usado para teste seguro).

const BR_OFFSET_MS = 3 * 60 * 60 * 1000;
const METRIC_LABELS = {
  premium: 'prêmio',
  policies: 'apólices',
  quotes: 'cotações',
  conversion: 'conversão',
  avg_commission: 'comissão média',
};
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function brasiliaNow(nowMs = Date.now()) {
  return new Date(nowMs - BR_OFFSET_MS); // UTC = parede de Brasília
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['master', 'admin'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const dryRun = payload?.args?.dry_run === true;

    const nowMs = Date.now();
    const br = brasiliaNow(nowMs);
    const day = br.getUTCDate();
    const month = br.getUTCMonth();
    const year = br.getUTCFullYear();
    const periodKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const periodLabel = `${MONTHS[month]} de ${year}`;

    // Só avalia na segunda metade do mês (a partir do dia 15). Antes disso,
    // não há base para julgar o ritmo.
    if (day < 15) {
      return Response.json({ success: true, skipped: 'antes_da_metade_do_mes', day, period: periodKey });
    }

    const monthStart = `${periodKey}-01`;
    const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-${new Date(year, month + 1, 0).getDate()}`;

    // Metas mensais ativas dos vendedores.
    const goals = await base44.asServiceRole.entities.Goal.filter({
      type: 'monthly',
      level: 'salesperson',
      status: 'active',
    });
    const inMonth = (goals || []).filter((g) => {
      const ps = (g.period_start || '').slice(0, 10);
      const pe = (g.period_end || '').slice(0, 10);
      return ps <= monthEnd && pe >= monthStart;
    });

    // Dedup: alertas já gerados para esta regra neste mês.
    const existing = await base44.asServiceRole.entities.SalesAlert.filter({
      rule_type: 'meta_abaixo_ritmo',
      period_key: periodKey,
    });
    const existingKeys = new Set((existing || []).map((a) => a.dedup_key));

    const candidates = [];
    for (const g of inMonth) {
      // Métrica primária: metrics[0] se existir, senão value/achieved (legado).
      let metric = g.metric;
      let target = g.value;
      let ach = g.achieved;
      if (Array.isArray(g.metrics) && g.metrics.length) {
        const m0 = g.metrics[0];
        metric = m0.metric;
        target = m0.value;
        ach = m0.achieved;
      }
      if (!target || target <= 0) continue;
      const ratio = (ach || 0) / target;
      if (ratio >= 0.5) continue;

      const vendedorEmail = g.target_id;
      if (!vendedorEmail) continue;
      const dedupKey = `meta_abaixo_ritmo_${vendedorEmail}_${periodKey}`;
      if (existingKeys.has(dedupKey)) continue;

      const pct = Math.round(ratio * 100);
      const metricLabel = METRIC_LABELS[metric] || 'produção';
      candidates.push({
        vendedor_email: vendedorEmail,
        vendedor_name: g.target_name || '',
        metric: metricLabel,
        pct,
        target,
        achieved: ach,
        dedup_key: dedupKey,
        goal_id: g.id,
      });
    }

    let created = 0;
    const createdList = [];
    if (!dryRun) {
      for (const c of candidates) {
        const message = `Olá ${c.vendedor_name || c.vendedor_email}, estamos na metade de ${periodLabel} e sua meta de ${c.metric} está em ${c.pct}% do previsto (${Math.round((c.achieved || 0) * 100) / 100} de ${Math.round(c.target * 100) / 100}). Que tal uma revisão com o Training Advisor para acelerar seu ritmo? Acesse Treinamentos e peça uma sessão de coaching.`;
        try {
          await base44.asServiceRole.entities.SalesAlert.create({
            rule_type: 'meta_abaixo_ritmo',
            rule_label: 'Meta abaixo do ritmo (metade do mês)',
            message,
            alert_kind: 'aviso',
            requires_response: false,
            priority: 'atencao',
            category: 'meta',
            context_label: `Meta ${c.metric} — ${periodLabel} (${c.pct}%)`,
            context_link: '/trainings',
            vendedor_email: c.vendedor_email,
            vendedor_name: c.vendedor_name,
            status: 'aberto',
            raised_at: new Date().toISOString(),
            dedup_key: c.dedup_key,
            period_key: periodKey,
            is_manual: false,
          });
          created++;
          createdList.push({ vendedor: c.vendedor_name || c.vendedor_email, pct: c.pct, metric: c.metric });
          existingKeys.add(c.dedup_key);
        } catch (_) { /* falha isolada por vendedor não bloqueia os demais */ }
      }
    }

    return Response.json({
      success: true,
      dry_run: dryRun,
      period: periodKey,
      period_label: periodLabel,
      day,
      goals_evaluated: inMonth.length,
      candidates: candidates.map((c) => ({ vendedor: c.vendedor_name || c.vendedor_email, pct: c.pct, metric: c.metric })),
      alerts_created: created,
      created: createdList,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}