import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { fmtBrDateTime, fmtBrDate, BR_OFFSET_MS, buildPlainReport, buildHtmlReport } from '../../shared/emailReports.ts';

// Secret compartilhado configurado na automação (function_args.secret).
// Bloqueia chamadas externas diretas fora da automação.
const AUTOMATION_SECRET = "qa_weekly_summary_9f2c4a7e1b3d5f8a0c6e2d4b7a9f1c3e";

// Estratégia: deslocar epoch em -3h para que getUTC* retorne o horário de
// parede de Brasília; ao final, somar +3h para retornar ao epoch real.
// Início (00:00) do dia de Brasília que contém nowMs.
function brasiliaDayStart(nowMs = Date.now()) {
  const br = new Date(nowMs - BR_OFFSET_MS); // UTC = parede BR
  br.setUTCHours(0, 0, 0, 0);
  return br.getTime() + BR_OFFSET_MS; // epoch de 00:00 BR em UTC real
}

// Segunda-feira 00:00 (horário de Brasília) da semana que contém nowMs.
function weekStart(nowMs = Date.now()) {
  const br = new Date(brasiliaDayStart(nowMs) - BR_OFFSET_MS); // UTC = parede BR, 00:00
  const dow = br.getUTCDay(); // 0=Dom..6=Sáb
  const diff = (dow === 0 ? 6 : dow - 1); // dias desde segunda
  br.setUTCDate(br.getUTCDate() - diff);
  br.setUTCHours(0, 0, 0, 0);
  return new Date(br.getTime() + BR_OFFSET_MS); // epoch de segunda 00:00 BR
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Modo padrão: semana atual (segunda até agora). Modo 'last_week': semana
    // anterior completa (segunda→domingo) — usado para envio de teste.
    const nowMs = Date.now();
    const useLastWeek = payload?.args?.mode === 'last_week';
    let startMs, endMs;
    if (useLastWeek) {
      // Semana anterior completa (seg→dom) em horário de Brasília.
      const todayStart = brasiliaDayStart(nowMs);
      const br = new Date(todayStart - BR_OFFSET_MS); // UTC = parede BR
      const dow = br.getUTCDay();
      // início do domingo atual (início desta semana se começar no domingo)
      const sundayMs = (() => {
        const s = new Date(br);
        s.setUTCDate(s.getUTCDate() - (dow === 0 ? 0 : dow));
        s.setUTCHours(0, 0, 0, 0);
        return s.getTime() + BR_OFFSET_MS;
      })();
      endMs = sundayMs + 24 * 60 * 60 * 1000 - 1; // domingo 23:59:59
      startMs = sundayMs - 6 * 24 * 60 * 60 * 1000; // segunda anterior
    } else {
      startMs = weekStart(nowMs).getTime();
      endMs = nowMs;
    }

    // Carrega cotações recentes (suficiente para uma semana) e revendas (para
    // resolver o nome da revenda de cada fechamento no relatório).
    const [quotes, resellerData] = await Promise.all([
      base44.asServiceRole.entities.Quote.list('-created_date', 500),
      base44.asServiceRole.entities.Reseller.list('-created_date', 500),
    ]);
    const resellerMap = {};
    (resellerData || []).forEach((r) => { resellerMap[r.id] = r.name; });

    // Cotações registradas (criadas) na semana — todos os status.
    const registered = quotes.filter((q) => {
      const t = new Date(q.created_date).getTime();
      return t >= startMs && t <= endMs;
    });

    // Negócios fechados (negocio_efetivado) na semana — medidos pela DATA DE EFETIVAÇÃO
    // (effectuated_at). A vigência pode cair em semana diferente do fechamento;
    // updated_date nunca é usado (regravações causavam inflação).
    const closed = quotes.filter((q) => {
      if (q.status !== 'negocio_efetivado') return false;
      const ref = q.effectuated_at || q.closing_coverage_start;
      const t = new Date(ref).getTime();
      return t >= startMs && t <= endMs;
    });

    const periodLabel = `${fmtBrDate(startMs)} a ${fmtBrDate(endMs)}`;
    const open = registered.filter((q) => q.status !== 'negocio_efetivado' && q.status !== 'negocio_perdido' && q.status !== 'cancelada');

    const subject = `Resumo Semanal de Fechamentos — ${periodLabel} (${closed.length} fechados)`;
    // Formato de apresentação (HTML) com cartões de KPI e tabela dos fechamentos.
    // O texto puro vai como alternativa multipart para clientes que não renderizam HTML.
    const plain = buildPlainReport({
      title: 'RESUMO SEMANAL DE PRODUÇÃO',
      periodLabel, registered, closed, open, nowMs, resellerMap,
    });
    const { html, closedPremium, closedCommission } = buildHtmlReport({
      title: 'Resumo Semanal de Produção',
      periodLabel, registered, closed, open, nowMs, resellerMap,
    });

    // Destinatários: override explícito (array de e-mails) ou todos os Masters (canal automático).
    const override = Array.isArray(payload?.args?.recipients)
      ? payload.args.recipients.filter((e) => typeof e === 'string' && e.trim()).map((e) => e.trim())
      : [];
    let recipients = [];
    if (override.length) {
      recipients = override;
    } else {
      try {
        const masters = await base44.asServiceRole.entities.User.filter({ role: 'master' });
        recipients = (masters || []).map((m) => m.email).filter(Boolean);
      } catch (_) { /* ignore */ }
    }
    let emailed = 0;
    for (const to of recipients) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({ to, subject, html, text: plain.body });
        emailed++;
      } catch (_) { /* falha por destinatário ignorada */ }
    }

    return Response.json({
      success: true,
      period: periodLabel,
      generated_at_brasilia: fmtBrDateTime(nowMs),
      registered_count: registered.length,
      closed_count: closed.length,
      closed_premium: closedPremium,
      closed_commission: closedCommission,
      recipients_count: recipients.length,
      emailed_count: emailed,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});