import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Secret compartilhado configurado na automação (function_args.secret).
// Bloqueia chamadas externas diretas fora da automação.
const AUTOMATION_SECRET = "qa_weekly_summary_9f2c4a7e1b3d5f8a0c6e2d4b7a9f1c3e";

const TZ = 'America/Sao_Paulo';

const brl = (v) => {
  const n = Number(v || 0);
  return isNaN(n) ? String(v ?? '-') : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('pt-BR', { timeZone: TZ });
};

// Converte epoch ms em string de data/hora em horário de Brasília.
const fmtBrDateTime = (ms) => new Date(ms).toLocaleString('pt-BR', { timeZone: TZ });
const fmtBrDate = (ms, opts) => new Date(ms).toLocaleDateString('pt-BR', { timeZone: TZ, ...(opts||{}) });

// Brasília = UTC-3 fixo (sem horário de verão desde 2019).
// Estratégia: deslocar epoch em -3h para que getUTC* retorne o horário de
// parede de Brasília; ao final, somar +3h para retornar ao epoch real.
const BR_OFFSET_MS = 3 * 3600 * 1000;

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

    const periodLabel = `${fmtBrDate(startMs)} a ${fmtBrDate(endMs)}`;
    const periodLabelShort = `${fmtBrDate(startMs, { day: '2-digit', month: 'short' })} – ${fmtBrDate(endMs, { day: '2-digit', month: 'short' })}`;

    const open = registered.filter((q) => q.status !== 'negocio_efetivado' && q.status !== 'negocio_perdido' && q.status !== 'cancelada');
    const avgTicket = closed.length ? closedPremium / closed.length : 0;
    const conversionRate = registered.length ? Math.round((closed.length / registered.length) * 100) : 0;

    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&','<':'<','>':'>','"':'"',"'":'&#39;' }[c]));

    const kpiCard = (label, value, sub, accent) => `
      <td style="width:25%;padding:8px;vertical-align:top;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background:${accent.bg};border:1px solid ${accent.border};border-radius:12px;">
          <tr><td style="padding:14px 16px;">
            <div style="font-size:11px;color:${accent.fg};font-weight:600;letter-spacing:.06em;text-transform:uppercase;">${label}</div>
            <div style="font-size:24px;color:${accent.fg};font-weight:700;margin:4px 0 2px;font-family:'Space Grotesk',Arial,sans-serif;">${value}</div>
            <div style="font-size:11px;color:${accent.fg};opacity:.8;">${sub}</div>
          </td></tr>
        </table>
      </td>`;

    const closedRows = closed.map((q, i) => `
      <tr style="background:${i % 2 ? '#F8FAFC' : '#ffffff'};">
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(q.process_number)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(q.client_name)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.type)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.closed_insurer || q.insurer)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;text-align:right;font-weight:700;font-family:'Space Grotesk',Arial,sans-serif;">${brl(q.total_premium)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.salesperson_name)}</td>
      </tr>`).join('');

    const openRows = open.slice(0, 25).map((q, i) => `
      <tr style="background:${i % 2 ? '#F8FAFC' : '#ffffff'};">
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(q.process_number)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(q.client_name)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.type)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.status)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.salesperson_name)}</td>
      </tr>`).join('');
    const openMore = open.length > 25 ? `<tr><td colspan="5" style="padding:10px 12px;font-size:11px;color:#94A3B8;text-align:center;">... e mais ${open.length - 25} cotação(ões) em andamento.</td></tr>` : '';

    const closedSection = closed.length ? `
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
        <tr><td style="padding:6px 0 10px;">
          <span style="display:inline-block;font-size:11px;font-weight:700;color:#0F172A;letter-spacing:.08em;text-transform:uppercase;border-left:3px solid #1268F3;padding-left:8px;">Negócios Fechados</span>
        </td></tr>
        <tr><td>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E9F0;border-radius:10px;overflow:hidden;">
            <tr style="background:#0F172A;">
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;letter-spacing:.04em;">Processo</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;letter-spacing:.04em;">Cliente</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;letter-spacing:.04em;">Ramo</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;letter-spacing:.04em;">Seguradora</th>
              <th align="right" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;letter-spacing:.04em;">Prêmio</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;letter-spacing:.04em;">Vendedor</th>
            </tr>
            ${closedRows}
            <tr style="background:#0F172A;">
              <td colspan="4" style="padding:11px 12px;font-size:12px;color:#E2E8F0;font-weight:600;text-align:right;">Total da semana</td>
              <td style="padding:11px 12px;font-size:14px;color:#ffffff;font-weight:700;text-align:right;font-family:'Space Grotesk',Arial,sans-serif;">${brl(closedPremium)}</td>
              <td style="padding:11px 12px;font-size:12px;color:#16A05D;font-weight:600;white-space:nowrap;">Comissão ${brl(closedCommission)}</td>
            </tr>
          </table>
        </td></tr>
      </table>` : '';

    const openSection = open.length ? `
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;">
        <tr><td style="padding:6px 0 10px;">
          <span style="display:inline-block;font-size:11px;font-weight:700;color:#0F172A;letter-spacing:.08em;text-transform:uppercase;border-left:3px solid #16A05D;padding-left:8px;">Cotações em Andamento (${open.length})</span>
        </td></tr>
        <tr><td>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E9F0;border-radius:10px;overflow:hidden;">
            <tr style="background:#F8FAFC;">
              <th align="left" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Processo</th>
              <th align="left" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Cliente</th>
              <th align="left" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Ramo</th>
              <th align="left" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Status</th>
              <th align="left" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Vendedor</th>
            </tr>
            ${openRows}${openMore}
          </table>
        </td></tr>
      </table>` : '';

    const subject = `📊 Resumo Semanal Wallerius Agro — ${periodLabelShort} (${closed.length} fechados)`;
    const body = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#F4F7FB;font-family:'Inter',Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F7FB;padding:24px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(16,24,40,.08);">
        <tr>
          <td style="background:#ffffff;padding:22px 28px;border-bottom:3px solid #1A3A6E;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="vertical-align:middle;">
                  <img src="https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/059e0d5bf_image-removebg-preview.png" alt="Wallerius Agro" height="46" style="display:block;max-height:46px;width:auto;" />
                  <div style="font-size:13px;color:#1A3A6E;font-weight:700;margin-top:8px;font-family:'Space Grotesk',Arial,sans-serif;">Resumo Semanal de Produção</div>
                </td>
                <td align="right" style="vertical-align:middle;">
                  <div style="display:inline-block;background:#F0F7E8;border:1px solid #4CAF50;border-radius:8px;padding:6px 14px;">
                    <span style="font-size:12px;color:#2E7D32;font-weight:600;">${esc(periodLabel)}</span>
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr><td style="padding:20px 24px 8px;">
          <table width="100%" cellpadding="0" cellspacing="0"><tr>
            ${kpiCard('Registradas', `${registered.length}`, 'cotações na semana', { bg:'#EFF6FF', border:'#BFDBFE', fg:'#1E3A8A' })}
            ${kpiCard('Fechados', `${closed.length}`, `conversão ${conversionRate}%`, { bg:'#ECFDF5', border:'#A7F3D0', fg:'#065F46' })}
            ${kpiCard('Prêmio Total', brl(closedPremium).replace('R$\u00A0','').replace('R$ ',''), 'negócios fechados', { bg:'#FEF3C7', border:'#FDE68A', fg:'#92400E' })}
            ${kpiCard('Comissão', brl(closedCommission).replace('R$\u00A0','').replace('R$ ',''), 'trabalhada', { bg:'#F3E8FF', border:'#DDD6FE', fg:'#5B21B6' })}
          </tr></table>
          ${avgTicket ? `<div style="font-size:11px;color:#94A3B8;padding:10px 0 0;">Ticket médio dos fechados: <b style="color:#475569;">${brl(avgTicket)}</b></div>` : ''}
        </td></tr>
        <tr><td style="padding:8px 24px 24px;">
          ${closedSection}${openSection}
        </td></tr>
        <tr><td style="padding:16px 24px;background:#F8FAFC;border-top:1px solid #E4E9F0;">
          <div style="font-size:11px;color:#94A3B8;text-align:center;">
            Relatório automático gerado em ${fmtBrDateTime(nowMs)} (horário de Brasília) · <span style="color:#4CAF50;font-weight:600;">Wallerius Agro</span>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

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
      generated_at_brasilia: fmtBrDateTime(nowMs),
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