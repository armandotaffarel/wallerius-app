import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { fmtBrDateTime, fmtBrDate, brasiliaMidnight, BR_OFFSET_MS, buildPlainReport } from '../../shared/emailReports.ts';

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
    const nowBr = new Date(nowMs - BR_OFFSET_MS); // UTC = parede BR
    const curYear = nowBr.getUTCFullYear();
    const curMonthIdx = nowBr.getUTCMonth();

    // Período: por padrão, último mês completo (executado no dia 01).
    // mode='current_month' usa o mês corrente até agora (para testes).
    let startMs, endMs, labelMonthIdx, labelYear;
    if (payload?.args?.mode === 'current_month') {
      startMs = brasiliaMidnight(curYear, curMonthIdx, 1);
      endMs = nowMs;
      labelMonthIdx = curMonthIdx;
      labelYear = curYear;
    } else {
      const prevYear = curMonthIdx === 0 ? curYear - 1 : curYear;
      const prevMonthIdx = curMonthIdx === 0 ? 11 : curMonthIdx - 1;
      startMs = brasiliaMidnight(prevYear, prevMonthIdx, 1);
      endMs = brasiliaMidnight(curYear, curMonthIdx, 1) - 1; // último ms do mês anterior
      labelMonthIdx = prevMonthIdx;
      labelYear = prevYear;
    }

    const monthLabelLong = `${MONTHS_PT_FULL[labelMonthIdx]} ${labelYear}`;
    const monthLabelShort = `${MONTHS_PT[labelMonthIdx]}/${String(labelYear).slice(2)}`;

    // Carrega um volume amplo de cotações do período + margem.
    const quotes = await base44.asServiceRole.entities.Quote.list('-created_date', 2000);

    const inPeriod = (q, refField) => {
      const ref = refField(q);
      const t = new Date(ref).getTime();
      return t >= startMs && t <= endMs;
    };

    // Cotações registradas (criadas) no mês.
    const registered = quotes.filter((q) => inPeriod(q, (x) => x.created_date));

    // Negócios fechados (negocio_efetivado) no mês — medidos pela DATA DE EFETIVAÇÃO
    // (effectuated_at), o momento real em que o negócio foi fechado. A vigência
    // (closing_coverage_start) pode cair em mês diferente do fechamento (ex.: fechado
    // em 03/08 com vigência 31/07), o que atribuía fechamentos de agosto ao relatório
    // de julho. updated_date nunca é usado (regravações causavam inflação).
    const closed = quotes.filter((q) => q.status === 'negocio_efetivado' && inPeriod(q, (x) => x.effectuated_at || x.closing_coverage_start));

    // Em andamento ao final do período (todos os abertos, não apenas criados no mês).
    const open = quotes.filter((q) => !['negocio_efetivado', 'negocio_perdido', 'cancelada'].includes(q.status));

    const periodLabel = monthLabelLong;
    const subject = `Resumo Mensal de Fechamentos — ${monthLabelLong} (${closed.length} fechados)`;
    const { body, closedPremium, closedNet, closedCommission, avgTicket, conversion: conversionRate } = buildPlainReport({
      title: `RESUMO MENSAL DE PRODUÇÃO — ${monthLabelLong.toUpperCase()}`,
      periodLabel: `${fmtBrDate(startMs)} a ${fmtBrDate(endMs)}`,
      registered, closed, open, nowMs,
    });

    // Envia a todos os Masters (canal automático).
    let emailed = 0;
    try {
      const masters = await base44.asServiceRole.entities.User.filter({ role: 'master' });
      for (const m of masters) {
        if (!m.email) continue;
        try {
          await base44.asServiceRole.integrations.Core.SendEmail({ to: m.email, subject, body });
          emailed++;
        } catch (_) { /* falha por usuário ignorada */ }
      }
    } catch (_) { /* ignore */ }

    return Response.json({
      success: true,
      period: periodLabel,
      period_short: monthLabelShort,
      generated_at_brasilia: fmtBrDateTime(nowMs),
      registered_count: registered.length,
      closed_count: closed.length,
      closed_premium: closedPremium,
      closed_net: closedNet,
      closed_commission: closedCommission,
      avg_ticket: avgTicket,
      conversion_rate: conversionRate,
      open_count: open.length,
      emailed_masters: emailed,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});