import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { brl, fmtBrDateTime, fmtBrDate, brasiliaMidnight, BR_OFFSET_MS } from '../../shared/emailReports.ts';
import {
  quoteToPolicyLike,
  indexMovementsByPolicy,
  applyMovementsToPolicies,
  monthKey,
} from '../../shared/policyEnrichment.ts';

// Secret compartilhado configurado na automação (function_args.secret).
// Bloqueia chamadas externas diretas fora da automação.
const AUTOMATION_SECRET = "qa_monthly_summary_7b3e9d2f1a5c8e4b6f0d2a8c5e1b9d3f";

const MONTHS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MONTHS_PT_FULL = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const nowMs = Date.now();
    const nowBr = new Date(nowMs - BR_OFFSET_MS);
    const curYear = nowBr.getUTCFullYear();
    const curMonthIdx = nowBr.getUTCMonth();

    // Período: por padrão, último mês completo (executado no dia 01).
    // mode='current_month' usa o mês corrente até agora (para testes).
    // year+month explícitos permitem reenvios pontuais.
    let startMs, endMs, labelMonthIdx, labelYear;
    if (payload?.args?.year && payload?.args?.month) {
      labelYear = Number(payload.args.year);
      labelMonthIdx = Number(payload.args.month) - 1;
      startMs = brasiliaMidnight(labelYear, labelMonthIdx, 1);
      endMs = brasiliaMidnight(labelMonthIdx === 11 ? labelYear + 1 : labelYear, (labelMonthIdx + 1) % 12, 1) - 1;
    } else if (payload?.args?.mode === 'current_month') {
      startMs = brasiliaMidnight(curYear, curMonthIdx, 1);
      endMs = nowMs;
      labelMonthIdx = curMonthIdx;
      labelYear = curYear;
    } else {
      const prevYear = curMonthIdx === 0 ? curYear - 1 : curYear;
      const prevMonthIdx = curMonthIdx === 0 ? 11 : curMonthIdx - 1;
      startMs = brasiliaMidnight(prevYear, prevMonthIdx, 1);
      endMs = brasiliaMidnight(curYear, curMonthIdx, 1) - 1;
      labelMonthIdx = prevMonthIdx;
      labelYear = prevYear;
    }

    const monthLabelLong = `${MONTHS_PT_FULL[labelMonthIdx]} ${labelYear}`;
    const monthLabelShort = `${MONTHS_PT[labelMonthIdx]}/${String(labelYear).slice(2)}`;
    const monthPrefix = `${labelYear}-${String(labelMonthIdx + 1).padStart(2, '0')}`;

    // === Base unificada — mesma lógica do Dashboard (MasterDashboard/allResellersData) ===
    // 1. Apólices reais + processos fechados convertidos para apólice-like
    // 2. Movimentações pós-emissão aplicadas algebricamente (prêmio/comissão vigentes)
    // 3. Filtro pelo INÍCIO DE VIGÊNCIA (start_date) — nunca pela data de fechamento
    const [policiesRaw, quotesRaw, movementsRaw] = await Promise.all([
      base44.asServiceRole.entities.Policy.list('-created_date', 3000),
      base44.asServiceRole.entities.Quote.list('-created_date', 3000),
      base44.asServiceRole.entities.PolicyMovement.list('-created_date', 3000).catch(() => []),
    ]);

    const effectuatedAsPolicies = quotesRaw
      .filter((q) => q.status === 'negocio_efetivado')
      .map(quoteToPolicyLike);
    const mergedPolicies = [...policiesRaw, ...effectuatedAsPolicies];

    const movementsByPolicy = indexMovementsByPolicy(movementsRaw);
    const enrichedPolicies = applyMovementsToPolicies(mergedPolicies, movementsByPolicy);

    // Filtra pelo início de vigência (start_date) = chave de mês exata do Dashboard.
    const monthPolicies = enrichedPolicies.filter((p) => monthKey(p) === monthPrefix);

    // KPIs financeiros — somam exatamente o prêmio e a comissão vigentes das apólices.
    const totalPremium = monthPolicies.reduce((s, p) => s + Number(p.premium || 0), 0);
    const totalCommission = monthPolicies.reduce((s, p) => s + Number(p.commission_value || 0), 0);
    const totalNet = monthPolicies.reduce((s, p) => s + Number(p.net_premium || p.premium || 0), 0);
    const count = monthPolicies.length;
    const avgTicket = count > 0 ? totalPremium / count : 0;
    // Comissão média geral = comissão total ÷ prêmio líquido total (média ponderada).
    const avgRate = totalNet > 0 ? (totalCommission / totalNet) * 100 : 0;

    // Cotações registradas no mês (criadas) — indicador operacional complementar.
    const registered = quotesRaw.filter((q) => {
      const t = new Date(q.created_date).getTime();
      return t >= startMs && t <= endMs;
    });

    // Em andamento ao final do período (todos os abertos).
    const open = quotesRaw.filter((q) => !['negocio_efetivado', 'negocio_perdido', 'cancelada'].includes(q.status));
    const conversionRate = registered.length ? Math.round((count / registered.length) * 100) : 0;

    // Detalhamento das apólices do mês (ordenado por prêmio decrescente).
    const dmy = (v) => {
      const s = String(v || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '--/--/----';
      const [y, m, d] = s.split('-');
      return `${d}/${m}/${y}`;
    };
    const pct = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? '-' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
    const money = (v) => brl(v).replace(/\u00A0/g, ' ');

    // === Resumo por vendedor ===
    const bySeller = {};
    for (const p of monthPolicies) {
      const key = p.salesperson_name || p.salesperson_email || 'Sem vendedor';
      if (!bySeller[key]) bySeller[key] = { count: 0, premium: 0, net: 0, commission: 0 };
      bySeller[key].count += 1;
      bySeller[key].premium += Number(p.premium || 0);
      bySeller[key].net += Number(p.net_premium || p.premium || 0);
      bySeller[key].commission += Number(p.commission_value || 0);
    }
    const sellerLines = Object.entries(bySeller)
      .map(([name, v]) => {
        const rate = v.net > 0 ? (v.commission / v.net) * 100 : 0;
        return [
          `${name}`,
          `   Apolices: ${v.count} | Premio: ${money(v.premium)} | Comissao: ${money(v.commission)} (${pct(rate.toFixed(2))})`,
        ].join('\n');
      })
      .join('\n\n');

    const polLines = [...monthPolicies]
      .sort((a, b) => Number(b.premium || 0) - Number(a.premium || 0))
      .map((p, i) => {
        const isQuote = String(p.id || '').startsWith('quote-');
        const label = isQuote
          ? `proc. ${p.policy_number || '-'}`
          : `apólice ${p.policy_number || '-'}`;
        return [
          `${i + 1}. ${p.client_name || 'Sem cliente'} (${label})`,
          `   Início de vigência: ${dmy(p.start_date)}`,
          `   Ramo: ${p.insurance_line || '-'} | Seguradora: ${p.insurer || '-'}`,
          `   Prêmio: ${money(p.premium)} | Comissão: ${money(p.commission_value)} (${pct(p.commission_rate)})`,
          `   Vendedor: ${p.salesperson_name || p.salesperson_email || '-'}`,
          p._has_movements ? `   Movimentações: ${p._movement_count} (status vigente: ${p.status})` : '',
        ].filter(Boolean).join('\n');
      }).join('\n\n');

    const subject = `Resumo Mensal Wallerius Agro - ${monthLabelLong} (${count} apolices vigentes)`;
    const body = [
      `RESUMO MENSAL DE PRODUCAO - ${monthLabelLong.toUpperCase()}`,
      `Periodo de ${fmtBrDate(startMs)} a ${fmtBrDate(endMs)}`,
      `Gerado em ${fmtBrDateTime(nowMs)} (horario de Brasilia)`,
      '',
      '====================================================',
      'INDICADORES DO MES (POR INICIO DE VIGENCIA)',
      '====================================================',
      `Apolices vigentes no mes: ${count}`,
      `Premio total: ${money(totalPremium)}`,
      `Premio liquido total: ${money(totalNet)}`,
      `Comissao total: ${money(totalCommission)}`,
      `Comissao media geral: ${pct(avgRate.toFixed(2))}`,
      `Ticket medio: ${money(avgTicket)}`,
      `Cotacoes registradas no mes: ${registered.length}`,
      `Conversao: ${conversionRate}%`,
      `Processos em aberto (hoje): ${open.length}`,
      '',
      '====================================================',
      'RESUMO POR VENDEDOR',
      '====================================================',
      Object.keys(bySeller).length ? sellerLines : 'Nenhum vendedor vinculado no periodo.',
      '',
      '====================================================',
      `APOLICES VIGENTES NO MES (${count})`,
      '====================================================',
      count ? polLines : 'Nenhuma apolice com inicio de vigencia no periodo.',
      '',
      '----------------------------------------------------',
      'Base unica: apolices reais + processos fechados (negocio_efetivado)',
      'convertidos para apolice, com movimentacoes pós-emissao aplicadas.',
      'Filtro pelo inicio de vigencia (start_date) — identico ao Dashboard.',
      '',
      'Wallerius Agro App',
    ].join('\n');

    // Destinatários: args.to (string ou lista) sobrescreve; padrão = todos os Masters.
    let recipients = [];
    if (payload?.args?.to) {
      recipients = Array.isArray(payload.args.to) ? payload.args.to : [payload.args.to];
    } else {
      try {
        const masters = await base44.asServiceRole.entities.User.filter({ role: 'master' });
        recipients = masters.map((m) => m.email).filter(Boolean);
      } catch (_) { /* ignore */ }
    }

    let emailed = 0;
    for (const to of recipients) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({ to, subject, body, from_name: 'Wallerius Agro App' });
        emailed++;
      } catch (_) { /* falha por destinatário ignorada */ }
    }

    return Response.json({
      success: true,
      period: monthLabelLong,
      period_short: monthLabelShort,
      generated_at_brasilia: fmtBrDateTime(nowMs),
      registered_count: registered.length,
      policies_count: count,
      total_premium: totalPremium,
      total_net: totalNet,
      total_commission: totalCommission,
      avg_rate: avgRate,
      avg_ticket: avgTicket,
      conversion_rate: conversionRate,
      open_count: open.length,
      emailed_masters: emailed,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});