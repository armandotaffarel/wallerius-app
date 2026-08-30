import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { brl, fmtBrDateTime, fmtBrDate, esc, kpiCard, brasiliaMidnight, BR_OFFSET_MS } from '../../shared/emailReports.ts';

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

    const closedPremium = closed.reduce((s, q) => s + Number(q.total_premium || 0), 0);
    const closedNet = closed.reduce((s, q) => s + Number(q.net_premium || 0), 0);
    const closedCommission = closed.reduce((s, q) => s + Number(q.worked_commission || 0), 0);

    const avgTicket = closed.length ? closedPremium / closed.length : 0;
    const conversionRate = registered.length ? Math.round((closed.length / registered.length) * 100) : 0;

    // Em andamento ao final do período (todos os abertos, não apenas criados no mês).
    const open = quotes.filter((q) => !['negocio_efetivado', 'negocio_perdido', 'cancelada'].includes(q.status));

    // Agregações
    const byVendedor = {};
    for (const q of closed) {
      const key = q.salesperson_name || q.salesperson_email || '—';
      if (!byVendedor[key]) byVendedor[key] = { count: 0, premium: 0, commission: 0, net: 0 };
      byVendedor[key].count++;
      byVendedor[key].premium += Number(q.total_premium || 0);
      byVendedor[key].commission += Number(q.worked_commission || 0);
      byVendedor[key].net += Number(q.net_premium || 0);
    }
    const vendedoresRows = Object.entries(byVendedor)
      .sort((a, b) => b[1].premium - a[1].premium)
      .map(([name, v], i) => `
      <tr style="background:${i % 2 ? '#F8FAFC' : '#ffffff'};">
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(name)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;text-align:center;">${v.count}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;text-align:right;font-weight:600;font-family:'Space Grotesk',Arial,sans-serif;">${brl(v.premium)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#16A05D;border-bottom:1px solid #EEF2F7;text-align:right;font-weight:600;">${brl(v.commission)}</td>
      </tr>`).join('');

    const byInsurer = {};
    for (const q of closed) {
      const key = q.closed_insurer || q.insurer || '—';
      if (!byInsurer[key]) byInsurer[key] = { count: 0, premium: 0 };
      byInsurer[key].count++;
      byInsurer[key].premium += Number(q.total_premium || 0);
    }
    const insurerRows = Object.entries(byInsurer)
      .sort((a, b) => b[1].premium - a[1].premium)
      .map(([name, v], i) => `
      <tr style="background:${i % 2 ? '#F8FAFC' : '#ffffff'};">
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;font-weight:600;">${esc(name)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#475569;border-bottom:1px solid #EEF2F7;text-align:center;">${v.count}</td>
        <td style="padding:9px 12px;font-size:12px;color:#0F172A;border-bottom:1px solid #EEF2F7;text-align:right;font-weight:600;font-family:'Space Grotesk',Arial,sans-serif;">${brl(v.premium)}</td>
      </tr>`).join('');

    const closedRows = closed
      .sort((a, b) => Number(b.total_premium || 0) - Number(a.total_premium || 0))
      .map((q, i) => `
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
          <span style="display:inline-block;font-size:11px;font-weight:700;color:#0F172A;letter-spacing:.08em;text-transform:uppercase;border-left:3px solid #1268F3;padding-left:8px;">Negócios Fechados no Mês</span>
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
              <td colspan="4" style="padding:11px 12px;font-size:12px;color:#E2E8F0;font-weight:600;text-align:right;">Total do mês</td>
              <td style="padding:11px 12px;font-size:14px;color:#ffffff;font-weight:700;text-align:right;font-family:'Space Grotesk',Arial,sans-serif;">${brl(closedPremium)}</td>
              <td style="padding:11px 12px;font-size:12px;color:#16A05D;font-weight:600;white-space:nowrap;">Comissão ${brl(closedCommission)}</td>
            </tr>
          </table>
        </td></tr>
      </table>` : `<p style="font-size:13px;color:#64748B;padding:10px 0;">Nenhum negócio fechado neste mês.</p>`;

    const vendedoresSection = vendedoresRows ? `
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;">
        <tr><td style="padding:6px 0 10px;">
          <span style="display:inline-block;font-size:11px;font-weight:700;color:#0F172A;letter-spacing:.08em;text-transform:uppercase;border-left:3px solid #16A05D;padding-left:8px;">Resumo por Vendedor</span>
        </td></tr>
        <tr><td>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E9F0;border-radius:10px;overflow:hidden;">
            <tr style="background:#F8FAFC;">
              <th align="left" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Vendedor</th>
              <th align="center" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Fechados</th>
              <th align="right" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Prêmio</th>
              <th align="right" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Comissão</th>
            </tr>
            ${vendedoresRows}
          </table>
        </td></tr>
      </table>` : '';

    const insurerSection = insurerRows ? `
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;">
        <tr><td style="padding:6px 0 10px;">
          <span style="display:inline-block;font-size:11px;font-weight:700;color:#0F172A;letter-spacing:.08em;text-transform:uppercase;border-left:3px solid #F59E0B;padding-left:8px;">Resumo por Seguradora</span>
        </td></tr>
        <tr><td>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E9F0;border-radius:10px;overflow:hidden;">
            <tr style="background:#F8FAFC;">
              <th align="left" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Seguradora</th>
              <th align="center" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Fechados</th>
              <th align="right" style="padding:9px 12px;font-size:11px;color:#64748B;font-weight:600;">Prêmio</th>
            </tr>
            ${insurerRows}
          </table>
        </td></tr>
      </table>` : '';

    const openSection = open.length ? `
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;">
        <tr><td style="padding:6px 0 10px;">
          <span style="display:inline-block;font-size:11px;font-weight:700;color:#0F172A;letter-spacing:.08em;text-transform:uppercase;border-left:3px solid #7C3AED;padding-left:8px;">Carteira em Andamento (${open.length})</span>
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

    const periodLabel = monthLabelLong;

    const subject = `📊 Resumo Mensal Wallerius Agro — ${monthLabelLong} (${closed.length} fechados)`;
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
                  <div style="font-size:13px;color:#1A3A6E;font-weight:700;margin-top:8px;font-family:'Space Grotesk',Arial,sans-serif;">Resumo Mensal de Produção</div>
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
            ${kpiCard('Registradas', `${registered.length}`, 'cotações no mês', { bg: '#EFF6FF', border: '#BFDBFE', fg: '#1E3A8A' })}
            ${kpiCard('Fechados', `${closed.length}`, `conversão ${conversionRate}%`, { bg: '#ECFDF5', border: '#A7F3D0', fg: '#065F46' })}
            ${kpiCard('Prêmio Total', brl(closedPremium).replace('R$\u00A0', '').replace('R$ ', ''), 'negócios fechados', { bg: '#FEF3C7', border: '#FDE68A', fg: '#92400E' })}
            ${kpiCard('Comissão', brl(closedCommission).replace('R$\u00A0', '').replace('R$ ', ''), 'trabalhada', { bg: '#F3E8FF', border: '#DDD6FE', fg: '#5B21B6' })}
            ${kpiCard('Ticket Médio', brl(avgTicket).replace('R$\u00A0', '').replace('R$ ', ''), `média por fechado`, { bg: '#F1F5F9', border: '#CBD5E1', fg: '#0F172A' })}
          </tr></table>
          <div style="font-size:11px;color:#94A3B8;padding:10px 0 0;">Prêmio líquido total: <b style="color:#475569;">${brl(closedNet)}</b></div>
        </td></tr>
        <tr><td style="padding:8px 24px 24px;">
          ${closedSection}${vendedoresSection}${insurerSection}${openSection}
        </td></tr>
        <tr><td style="padding:16px 24px;background:#F8FAFC;border-top:1px solid #E4E9F0;">
          <div style="font-size:11px;color:#94A3B8;text-align:center;">
            Relatório mensal gerado em ${fmtBrDateTime(nowMs)} (horário de Brasília) · <span style="color:#4CAF50;font-weight:600;">Wallerius Agro</span>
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