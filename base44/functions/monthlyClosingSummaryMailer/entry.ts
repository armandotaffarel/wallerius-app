import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { brl, esc, kpiCard, fmtBrDateTime, fmtBrDate, brasiliaMidnight, BR_OFFSET_MS } from '../../shared/emailReports.ts';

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
    if (payload?.args?.year && payload?.args?.month) {
      // Mês explícito (month = 1..12), para reenvios pontuais.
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
    // Mesma base de cálculo do Dashboard: vigência do fechamento (closing_coverage_start)
    // tem prioridade; effectuated_at/created_date apenas como fallback.
    const closed = quotes.filter((q) => q.status === 'negocio_efetivado' && inPeriod(q, (x) => x.closing_coverage_start || x.effectuated_at || x.created_date));

    // Em andamento ao final do período (todos os abertos, não apenas criados no mês).
    const open = quotes.filter((q) => !['negocio_efetivado', 'negocio_perdido', 'cancelada'].includes(q.status));

    const periodLabel = monthLabelLong;
    const closedPremium = closed.reduce((s, q) => s + Number(q.total_premium || 0), 0);
    const closedNet = closed.reduce((s, q) => s + Number(q.net_premium || 0), 0);
    const closedCommission = closed.reduce((s, q) => s + Number(q.worked_commission || 0), 0);
    const avgTicket = closed.length ? closedPremium / closed.length : 0;
    const conversionRate = registered.length ? Math.round((closed.length / registered.length) * 100) : 0;
    const noCents = (v) => brl(v).replace(/^R\$\s*/, '').replace(/^R\$\u00A0/, '');
    // Data (YYYY-MM-DD ou ISO) → DD/MM/AAAA, sem conversão de fuso.
    const dmy = (v) => {
      const s = String(v || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '—';
      const [y, m, d] = s.split('-');
      return `${d}/${m}/${y}`;
    };
    const pct = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? '—' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
    // Comissão média geral = comissão total ÷ prêmio líquido total (média ponderada).
    const closedAvgRate = closedNet > 0 ? (closedCommission / closedNet) * 100 : 0;

    const closedRows = [...closed]
      .sort((a, b) => Number(b.total_premium || 0) - Number(a.total_premium || 0))
      .map((q, i) => `
      <tr style="background:${i % 2 ? '#F8FAFC' : '#ffffff'};">
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(q.process_number)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;white-space:nowrap;">${dmy(q.closing_coverage_start || q.effectuated_at || q.created_date)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(q.client_name)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.type)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.closed_insurer || q.insurer)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;text-align:right;font-weight:700;font-family:'Space Grotesk',Arial,sans-serif;">${brl(q.total_premium)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;text-align:center;font-weight:600;">${pct(q.commission_rate_worked)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#16A05D;border-bottom:1px solid #EEF2F7;text-align:right;">${brl(q.worked_commission)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(q.salesperson_name || q.salesperson_email)}</td>
      </tr>`).join('');

    const closedSection = closed.length ? `
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
        <tr><td style="padding:6px 0 10px;">
          <span style="display:inline-block;font-size:11px;font-weight:700;color:#0F172A;letter-spacing:.08em;text-transform:uppercase;border-left:3px solid #1268F3;padding-left:8px;">Negócios Fechados no Mês</span>
        </td></tr>
        <tr><td>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E9F0;border-radius:10px;overflow:hidden;">
            <tr style="background:#0F172A;">
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Processo</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Fechamento</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Cliente</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Ramo</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Seguradora</th>
              <th align="right" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Prêmio</th>
              <th align="center" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">% Com.</th>
              <th align="right" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Comissão</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Vendedor</th>
            </tr>
            ${closedRows}
            <tr style="background:#0F172A;">
              <td colspan="5" style="padding:11px 12px;font-size:12px;color:#E2E8F0;font-weight:600;text-align:right;">Total do mês</td>
              <td style="padding:11px 12px;font-size:14px;color:#ffffff;font-weight:700;text-align:right;font-family:'Space Grotesk',Arial,sans-serif;">${brl(closedPremium)}</td>
              <td style="padding:11px 12px;font-size:12px;color:#ffffff;font-weight:700;text-align:center;">${pct(closedAvgRate.toFixed(2))}</td>
              <td style="padding:11px 12px;font-size:12px;color:#16A05D;font-weight:700;text-align:right;">${brl(closedCommission)}</td>
              <td style="padding:11px 12px;font-size:11px;color:#94A3B8;">média geral</td>
            </tr>
          </table>
        </td></tr>
      </table>` : '<div style="font-size:12px;color:#94A3B8;padding:12px 0;">Nenhum negócio fechado no período.</div>';

    // === Base 2: Apólices registradas (mesma base do Dashboard — vigência iniciando no mês) ===
    const monthPrefix = `${labelYear}-${String(labelMonthIdx + 1).padStart(2, '0')}`;
    const allPolicies = await base44.asServiceRole.entities.Policy.list('-created_date', 3000);
    const monthPolicies = allPolicies.filter((p) => String(p.start_date || '').slice(0, 7) === monthPrefix);
    const polPremium = monthPolicies.reduce((s, p) => s + Number(p.premium || 0), 0);
    const polCommission = monthPolicies.reduce((s, p) => s + Number(p.commission_value || 0), 0);
    // Base da comissão: prêmio líquido quando informado, senão o prêmio.
    const polNet = monthPolicies.reduce((s, p) => s + Number(p.net_premium || p.premium || 0), 0);
    const polAvgRate = polNet > 0 ? (polCommission / polNet) * 100 : 0;

    const polRows = [...monthPolicies]
      .sort((a, b) => Number(b.premium || 0) - Number(a.premium || 0))
      .map((p, i) => `
      <tr style="background:${i % 2 ? '#F8FAFC' : '#ffffff'};">
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(p.policy_number)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;white-space:nowrap;">${dmy(p.start_date)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(p.client_name)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(p.insurance_line)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;">${esc(p.insurer)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;text-align:right;font-weight:700;font-family:'Space Grotesk',Arial,sans-serif;">${brl(p.premium)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;text-align:center;font-weight:600;">${pct(p.commission_rate)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#16A05D;border-bottom:1px solid #EEF2F7;text-align:right;">${brl(p.commission_value)}</td>
      </tr>`).join('');

    const policiesSection = `
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;">
        <tr><td style="padding:6px 0 4px;">
          <span style="display:inline-block;font-size:11px;font-weight:700;color:#0F172A;letter-spacing:.08em;text-transform:uppercase;border-left:3px solid #16A05D;padding-left:8px;">Apólices Registradas no Mês (base do Dashboard)</span>
        </td></tr>
        <tr><td style="padding:0 0 10px;">
          <span style="font-size:11px;color:#94A3B8;">${monthPolicies.length} apólice(s) com vigência iniciando no mês · Prêmio ${brl(polPremium)} · Comissão ${brl(polCommission)} · Comissão média geral <b style="color:#16A05D;">${pct(polAvgRate.toFixed(2))}</b></span>
        </td></tr>
        <tr><td>
        ${monthPolicies.length ? `
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E9F0;border-radius:10px;overflow:hidden;">
            <tr style="background:#0F172A;">
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Apólice</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Início vig.</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Cliente</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Ramo</th>
              <th align="left" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Seguradora</th>
              <th align="right" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Prêmio</th>
              <th align="center" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">% Com.</th>
              <th align="right" style="padding:10px 12px;font-size:11px;color:#94A3B8;font-weight:600;">Comissão</th>
            </tr>
            ${polRows}
            <tr style="background:#0F172A;">
              <td colspan="5" style="padding:11px 12px;font-size:12px;color:#E2E8F0;font-weight:600;text-align:right;">Total do mês</td>
              <td style="padding:11px 12px;font-size:14px;color:#ffffff;font-weight:700;text-align:right;font-family:'Space Grotesk',Arial,sans-serif;">${brl(polPremium)}</td>
              <td style="padding:11px 12px;font-size:12px;color:#ffffff;font-weight:700;text-align:center;">${pct(polAvgRate.toFixed(2))}</td>
              <td style="padding:11px 12px;font-size:12px;color:#16A05D;font-weight:700;text-align:right;">${brl(polCommission)}</td>
            </tr>
          </table>` : '<div style="font-size:12px;color:#94A3B8;padding:12px 0;">Nenhuma apólice com vigência iniciando no período.</div>'}
        </td></tr>
        <tr><td style="padding:12px 0 0;">
          <div style="font-size:11px;color:#94A3B8;line-height:1.6;background:#F8FAFC;border:1px solid #E4E9F0;border-radius:8px;padding:10px 12px;">
            As duas bases são independentes: <b style="color:#475569;">Fechamentos</b> considera processos fechados no app (por vigência do fechamento);
            <b style="color:#475569;">Apólices</b> considera registros da Gestão de Apólices (por início de vigência), incluindo apólices importadas sem processo vinculado.
          </div>
        </td></tr>
      </table>`;

    const subject = `📊 Resumo Mensal Wallerius Agro — ${monthLabelLong} (${closed.length} fechados · ${monthPolicies.length} apólices)`;
    const body = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#F4F7FB;font-family:'Inter',Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F7FB;padding:24px 0;">
    <tr><td align="center">
      <table width="640" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(16,24,40,.08);">
        <tr>
          <td style="background:#ffffff;padding:22px 28px;border-bottom:3px solid #1A3A6E;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="vertical-align:middle;">
                  <img src="https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/059e0d5bf_image-removebg-preview.png" alt="Wallerius Agro" height="46" style="display:block;max-height:46px;width:auto;" />
                  <div style="font-size:13px;color:#1A3A6E;font-weight:700;margin-top:8px;font-family:'Space Grotesk',Arial,sans-serif;">Resumo Mensal de Produção</div>
                </td>
                <td align="right" style="vertical-align:middle;">
                  <div style="display:inline-block;background:#F0F7E8;border:1px solid #4CAF50;border-radius:8px;padding:6px 14px;">
                    <span style="font-size:12px;color:#2E7D32;font-weight:600;">${esc(monthLabelLong)}</span>
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr><td style="padding:20px 20px 8px;">
          <table width="100%" cellpadding="0" cellspacing="0"><tr>
            ${kpiCard('Registradas', `${registered.length}`, 'cotações no mês', { bg:'#EFF6FF', border:'#BFDBFE', fg:'#1E3A8A' })}
            ${kpiCard('Fechados', `${closed.length}`, `conversão ${conversionRate}%`, { bg:'#ECFDF5', border:'#A7F3D0', fg:'#065F46' })}
            ${kpiCard('Prêmio Total', noCents(closedPremium), 'negócios fechados', { bg:'#FEF3C7', border:'#FDE68A', fg:'#92400E' })}
            ${kpiCard('Comissão', noCents(closedCommission), 'trabalhada', { bg:'#F3E8FF', border:'#DDD6FE', fg:'#5B21B6' })}
            ${kpiCard('Ticket Médio', noCents(avgTicket), 'média por fechado', { bg:'#F1F5F9', border:'#E2E8F0', fg:'#0F172A' })}
          </tr></table>
          <div style="font-size:11px;color:#94A3B8;padding:10px 8px 0;">Prêmio líquido total: <b style="color:#475569;">${brl(closedNet)}</b> · Comissão média geral dos fechamentos: <b style="color:#16A05D;">${pct(closedAvgRate.toFixed(2))}</b></div>
        </td></tr>
        <tr><td style="padding:8px 24px 24px;">${closedSection}${policiesSection}</td></tr>
        <tr><td style="padding:16px 24px;background:#F8FAFC;border-top:1px solid #E4E9F0;">
          <div style="font-size:11px;color:#94A3B8;text-align:center;">
            Período de ${fmtBrDate(startMs)} a ${fmtBrDate(endMs)} · gerado em ${fmtBrDateTime(nowMs)} (horário de Brasília) · <span style="color:#4CAF50;font-weight:600;">Wallerius Agro</span>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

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
      policies_count: monthPolicies.length,
      policies_premium: polPremium,
      policies_commission: polCommission,
      open_count: open.length,
      emailed_masters: emailed,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});