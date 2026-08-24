import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Secret compartilhado configurado na automação (function_args.secret).
// Bloqueia chamadas externas diretas fora da automação.
const AUTOMATION_SECRET = "qa_weekly_summary_9f2c4a7e1b3d5f8a0c6e2d4b7a9f1c3e";

const brl = (v) => {
  const n = Number(v || 0);
  return isNaN(n) ? String(v ?? '-') : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('pt-BR');
};

// Início da semana atual (segunda-feira 00:00, horário local).
function weekStart(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const dow = d.getDay(); // 0=Dom..6=Sáb
  const diff = (dow === 0 ? 6 : dow - 1); // dias desde segunda
  d.setDate(d.getDate() - diff);
  return d;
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
    const useLastWeek = payload?.args?.mode === 'last_week';
    let start, end;
    if (useLastWeek) {
      end = new Date();
      end.setHours(0, 0, 0, 0);
      // volta para o domingo do início desta semana, depois 7 dias
      const d = new Date(end);
      const dow = d.getDay();
      d.setDate(d.getDate() - (dow === 0 ? 0 : dow));
      end = new Date(d.getTime() + 24 * 60 * 60 * 1000 - 1); // domingo 23:59:59
      start = new Date(d.getTime() - 6 * 24 * 60 * 60 * 1000); // segunda anterior
    } else {
      start = weekStart();
      end = new Date();
    }
    const startMs = start.getTime();
    const endMs = end.getTime();

    // Carrega cotações recentes (suficiente para uma semana).
    const quotes = await base44.asServiceRole.entities.Quote.list('-created_date', 500);

    // Cotações registradas (criadas) na semana — todos os status.
    const registered = quotes.filter((q) => {
      const t = new Date(q.created_date).getTime();
      return t >= startMs && t <= endMs;
    });

    // Negócios fechados (negocio_efetivado) na semana.
    const closed = quotes.filter((q) => {
      if (q.status !== 'negocio_efetivado') return false;
      const ref = q.effectuated_at || q.closing_coverage_start || q.updated_date;
      const t = new Date(ref).getTime();
      return t >= startMs && t <= endMs;
    });

    const closedPremium = closed.reduce((s, q) => s + Number(q.total_premium || 0), 0);
    const closedCommission = closed.reduce((s, q) => s + Number(q.worked_commission || 0), 0);

    // Resumo textual do e-mail.
    const periodLabel = `${start.toLocaleDateString('pt-BR')} a ${end.toLocaleDateString('pt-BR')}`;
    const lines = [];
    lines.push(`Resumo Semanal — ${periodLabel}`);
    lines.push('');
    lines.push(`Cotações registradas na semana: ${registered.length}`);
    lines.push(`Negócios fechados na semana: ${closed.length}`);
    lines.push(`Prêmio total (fechados): ${brl(closedPremium)}`);
    lines.push(`Comissão trabalhada (fechados): ${brl(closedCommission)}`);
    lines.push('');

    if (closed.length) {
      lines.push('— Negócios fechados —');
      closed.forEach((q) => {
        const ramo = q.type || '—';
        lines.push(`• ${q.process_number || '—'} | ${q.client_name || '—'} | ${ramo} | ${q.closed_insurer || q.insurer || '—'} | Prêmio: ${brl(q.total_premium)} | ${q.salesperson_name || '—'}`);
      });
      lines.push('');
    }

    if (registered.length) {
      const open = registered.filter((q) => q.status !== 'negocio_efetivado' && q.status !== 'negocio_perdido' && q.status !== 'cancelada');
      if (open.length) {
        lines.push('— Cotações em andamento (registradas, não fechadas) —');
        open.slice(0, 25).forEach((q) => {
          lines.push(`• ${q.process_number || '—'} | ${q.client_name || '—'} | ${q.type || '—'} | ${q.status} | ${q.salesperson_name || '—'}`);
        });
        if (open.length > 25) lines.push(`... e mais ${open.length - 25} cotação(ões).`);
      }
    }

    lines.push('');
    lines.push('— Wallerius Corretora de Seguros');

    const subject = `Resumo Semanal Wallerius — ${periodLabel} (${closed.length} fechados)`;
    const body = lines.join('\n');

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
      registered_count: registered.length,
      closed_count: closed.length,
      closed_premium: closedPremium,
      closed_commission: closedCommission,
      emailed_masters: emailed,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});