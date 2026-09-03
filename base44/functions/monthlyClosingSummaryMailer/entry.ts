import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { brl, fmtBrDateTime, fmtBrDate, brasiliaMidnight, BR_OFFSET_MS } from '../../shared/emailReports.ts';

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
    // Data (YYYY-MM-DD ou ISO) → DD/MM/AAAA, sem conversão de fuso.
    const dmy = (v) => {
      const s = String(v || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '--/--/----';
      const [y, m, d] = s.split('-');
      return `${d}/${m}/${y}`;
    };
    const pct = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? '-' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
    // Comissão média geral = comissão total ÷ prêmio líquido total (média ponderada).
    const closedAvgRate = closedNet > 0 ? (closedCommission / closedNet) * 100 : 0;
    const money = (v) => brl(v).replace(/\u00A0/g, ' ');

    const closedLines = [...closed]
      .sort((a, b) => Number(b.total_premium || 0) - Number(a.total_premium || 0))
      .map((q, i) => [
        `${i + 1}. ${q.client_name || 'Sem cliente'} (proc. ${q.process_number || '-'})`,
        `   Fechamento/vigência: ${dmy(q.closing_coverage_start || q.effectuated_at || q.created_date)}`,
        `   Ramo: ${q.type || '-'} | Seguradora: ${q.closed_insurer || q.insurer || '-'}`,
        `   Prêmio: ${money(q.total_premium)} | Comissão: ${money(q.worked_commission)} (${pct(q.commission_rate_worked)})`,
        `   Vendedor: ${q.salesperson_name || q.salesperson_email || '-'}`,
      ].join('\n')).join('\n\n');

    // === Base 2: Apólices registradas (mesma base do Dashboard — vigência iniciando no mês) ===
    const monthPrefix = `${labelYear}-${String(labelMonthIdx + 1).padStart(2, '0')}`;
    const allPolicies = await base44.asServiceRole.entities.Policy.list('-created_date', 3000);
    const monthPolicies = allPolicies.filter((p) => String(p.start_date || '').slice(0, 7) === monthPrefix);
    const polPremium = monthPolicies.reduce((s, p) => s + Number(p.premium || 0), 0);
    const polCommission = monthPolicies.reduce((s, p) => s + Number(p.commission_value || 0), 0);
    // Base da comissão: prêmio líquido quando informado, senão o prêmio.
    const polNet = monthPolicies.reduce((s, p) => s + Number(p.net_premium || p.premium || 0), 0);
    const polAvgRate = polNet > 0 ? (polCommission / polNet) * 100 : 0;

    const polLines = [...monthPolicies]
      .sort((a, b) => Number(b.premium || 0) - Number(a.premium || 0))
      .map((p, i) => [
        `${i + 1}. ${p.client_name || 'Sem cliente'} (apólice ${p.policy_number || '-'})`,
        `   Início de vigência: ${dmy(p.start_date)}`,
        `   Ramo: ${p.insurance_line || '-'} | Seguradora: ${p.insurer || '-'}`,
        `   Prêmio: ${money(p.premium)} | Comissão: ${money(p.commission_value)} (${pct(p.commission_rate)})`,
      ].join('\n')).join('\n\n');

    const subject = `Resumo Mensal Wallerius Agro - ${monthLabelLong} (${closed.length} fechados / ${monthPolicies.length} apolices)`;
    const body = [
      `RESUMO MENSAL DE PRODUCAO - ${monthLabelLong.toUpperCase()}`,
      `Periodo de ${fmtBrDate(startMs)} a ${fmtBrDate(endMs)}`,
      `Gerado em ${fmtBrDateTime(nowMs)} (horario de Brasilia)`,
      '',
      '====================================================',
      'INDICADORES DO MES (FECHAMENTOS NO APP)',
      '====================================================',
      `Cotacoes registradas: ${registered.length}`,
      `Negocios fechados: ${closed.length} (conversao ${conversionRate}%)`,
      `Premio total: ${money(closedPremium)}`,
      `Premio liquido total: ${money(closedNet)}`,
      `Comissao trabalhada: ${money(closedCommission)}`,
      `Comissao media geral: ${pct(closedAvgRate.toFixed(2))}`,
      `Ticket medio: ${money(avgTicket)}`,
      `Processos em aberto (hoje): ${open.length}`,
      '',
      '====================================================',
      `NEGOCIOS FECHADOS NO MES (${closed.length})`,
      '====================================================',
      closed.length ? closedLines : 'Nenhum negocio fechado no periodo.',
      '',
      '====================================================',
      `APOLICES REGISTRADAS NO MES (${monthPolicies.length}) - BASE DO DASHBOARD`,
      '====================================================',
      `Premio: ${money(polPremium)} | Comissao: ${money(polCommission)} | Comissao media geral: ${pct(polAvgRate.toFixed(2))}`,
      '',
      monthPolicies.length ? polLines : 'Nenhuma apolice com vigencia iniciando no periodo.',
      '',
      '----------------------------------------------------',
      'As duas bases sao independentes: FECHAMENTOS considera processos fechados no app',
      '(por vigencia do fechamento); APOLICES considera registros da Gestao de Apolices',
      '(por inicio de vigencia), incluindo apolices importadas sem processo vinculado.',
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
      period: periodLabel,
      period_short: monthLabelShort,
      generated_at_brasilia: fmtBrDateTime(nowMs),
      registered_count: registered.length,
      closed_count: closed.length,
      closed_premium: closedPremium,
      closed_net: closedNet,
      closed_commission: closedCommission,
      closed_avg_rate: closedAvgRate,
      avg_ticket: avgTicket,
      conversion_rate: conversionRate,
      policies_count: monthPolicies.length,
      policies_premium: polPremium,
      policies_commission: polCommission,
      policies_avg_rate: polAvgRate,
      open_count: open.length,
      emailed_masters: emailed,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});