import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { fmtBrDateTime, fmtBrDate, BR_OFFSET_MS } from '../../shared/emailReports.ts';

// Destinatário fixo definido pelo solicitante.
const RECIPIENT = 'mateusalvessalles@gmail.com';

// Secret da automação (function_args.secret) — bloqueia chamadas externas diretas.
const AUTOMATION_SECRET = 'qa_weekly_detailed_7b3c9d2e5f8a1c4e6b0d2a8f';

const fmtBRL = (v) =>
  v == null || isNaN(Number(v)) ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtPct = (v) =>
  v == null || isNaN(Number(v)) ? '—' : `${Number(v).toFixed(2).replace('.', ',')}%`;
const esc = (s) => String(s ?? '')
  .replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>').replace(/"/g, '"');

// Início (00:00) do dia de Brasília que contém nowMs.
function brasiliaDayStart(nowMs = Date.now()) {
  const br = new Date(nowMs - BR_OFFSET_MS);
  br.setUTCHours(0, 0, 0, 0);
  return br.getTime() + BR_OFFSET_MS;
}

// Semana anterior completa (seg→dom) em horário de Brasília.
function lastWeekRange(nowMs = Date.now()) {
  const todayStart = brasiliaDayStart(nowMs);
  const br = new Date(todayStart - BR_OFFSET_MS);
  const dow = br.getUTCDay();
  const sundayMs = (() => {
    const s = new Date(br);
    s.setUTCDate(s.getUTCDate() - (dow === 0 ? 0 : dow));
    s.setUTCHours(0, 0, 0, 0);
    return s.getTime() + BR_OFFSET_MS;
  })();
  const endMs = sundayMs + 86400000 - 1;
  const startMs = sundayMs - 6 * 86400000;
  return { startMs, endMs };
}

function buildHtml({ periodLabel, rows, totals, generated, conversionPct, novo, renovacao, nowMs }) {
  const logo = 'https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/010368818_logo.png';
  const appUrl = 'https://walleriusseguros.app';

  const kpiCard = (label, value, sub = '') => `
    <td style="width:25%;padding:6px;">
      <div style="background:#ffffff;border:1px solid #dfe4ec;border-radius:14px;padding:18px 14px;text-align:center;">
        <div style="font-size:11px;letter-spacing:0.4px;color:#606c80;text-transform:uppercase;font-family:Inter,Arial,sans-serif;">${label}</div>
        <div style="font-size:22px;font-weight:700;color:#1b202c;margin-top:6px;font-family:'Space Grotesk',Arial,sans-serif;">${value}</div>
        ${sub ? `<div style="font-size:11px;color:#606c80;margin-top:4px;font-family:Inter,Arial,sans-serif;">${sub}</div>` : ''}
      </div>
    </td>`;

  const head = `
    <tr style="background:#0f69fa;color:#ffffff;">
      <th style="padding:11px 10px;text-align:left;font-size:11px;letter-spacing:0.4px;text-transform:uppercase;font-family:Inter,Arial,sans-serif;">Segurado</th>
      <th style="padding:11px 10px;text-align:left;font-size:11px;letter-spacing:0.4px;text-transform:uppercase;font-family:Inter,Arial,sans-serif;">Seguradora</th>
      <th style="padding:11px 10px;text-align:right;font-size:11px;letter-spacing:0.4px;text-transform:uppercase;font-family:Inter,Arial,sans-serif;">Prêmio Total</th>
      <th style="padding:11px 10px;text-align:right;font-size:11px;letter-spacing:0.4px;text-transform:uppercase;font-family:Inter,Arial,sans-serif;">% Comissão</th>
      <th style="padding:11px 10px;text-align:right;font-size:11px;letter-spacing:0.4px;text-transform:uppercase;font-family:Inter,Arial,sans-serif;">Comissão Gerada</th>
    </tr>`;

  const bodyRows = rows.map((r, i) => `
    <tr style="background:${i % 2 === 0 ? '#ffffff' : '#f4f7fa'};border-bottom:1px solid #dfe4ec;">
      <td style="padding:11px 10px;font-size:13px;color:#1b202c;font-family:Inter,Arial,sans-serif;">${esc(r.client_name) || '—'}</td>
      <td style="padding:11px 10px;font-size:13px;color:#1b202c;font-family:Inter,Arial,sans-serif;">${esc(r.insurer) || '—'}</td>
      <td style="padding:11px 10px;font-size:13px;color:#1b202c;text-align:right;font-family:Inter,Arial,sans-serif;white-space:nowrap;">${fmtBRL(r.total_premium)}</td>
      <td style="padding:11px 10px;font-size:13px;color:#1b202c;text-align:right;font-family:Inter,Arial,sans-serif;white-space:nowrap;">${fmtPct(r.commission_rate_worked)}</td>
      <td style="padding:11px 10px;font-size:13px;color:#1b202c;text-align:right;font-family:Inter,Arial,sans-serif;white-space:nowrap;">${fmtBRL(r.worked_commission)}</td>
    </tr>`).join('');

  const totalRow = `
    <tr style="background:#eef2f8;border-top:2px solid #0f69fa;">
      <td colspan="2" style="padding:12px 10px;font-size:13px;font-weight:700;color:#1b202c;font-family:Inter,Arial,sans-serif;">TOTAL (${rows.length} fechamento${rows.length === 1 ? '' : 's'})</td>
      <td style="padding:12px 10px;font-size:13px;font-weight:700;color:#1b202c;text-align:right;font-family:Inter,Arial,sans-serif;white-space:nowrap;">${fmtBRL(totals.premium)}</td>
      <td></td>
      <td style="padding:12px 10px;font-size:13px;font-weight:700;color:#0f69fa;text-align:right;font-family:Inter,Arial,sans-serif;white-space:nowrap;">${fmtBRL(totals.commission)}</td>
    </tr>`;

  const tableHtml = rows.length
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #dfe4ec;border-radius:14px;overflow:hidden;">${head}${bodyRows}${totalRow}</table>`
    : `<div style="background:#ffffff;border:1px solid #dfe4ec;border-radius:14px;padding:24px;text-align:center;color:#606c80;font-family:Inter,Arial,sans-serif;">Nenhum fechamento efetivado na semana.</div>`;

  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f4f7fa;font-family:Inter,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fa;padding:24px 0;">
    <tr><td align="center">
      <table width="640" cellpadding="0" cellspacing="0" style="background:#f4f7fa;">
        <tr><td style="background:#0f69fa;border-radius:14px;padding:20px 24px;">
          <table width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="vertical-align:middle;"><img src="${logo}" alt="Wallerius App" height="34" style="display:block;"/></td>
            <td align="right" style="vertical-align:middle;color:#ffffff;font-family:'Space Grotesk',Arial,sans-serif;font-size:15px;font-weight:700;">Relatório Semanal de Fechamentos</td>
          </tr></table>
        </td></tr>

        <tr><td style="padding:20px 4px 6px;color:#1b202c;font-family:'Space Grotesk',Arial,sans-serif;font-size:20px;font-weight:700;">Semana de ${fmtBrDate(periodLabel.startMs)} a ${fmtBrDate(periodLabel.endMs)}</td></tr>
        <tr><td style="padding:0 4px 16px;color:#606c80;font-size:13px;font-family:Inter,Arial,sans-serif;">Gerado em ${fmtBrDateTime(nowMs)} • ${rows.length} fechamento${rows.length === 1 ? '' : 's'} • ${generated} cotação${generated === 1 ? '' : 'ões'} gerada${generated === 1 ? '' : 's'}</td></tr>

        <tr><td>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              ${kpiCard('Fechamentos', rows.length)}
              ${kpiCard('Prêmio Total', fmtBRL(totals.premium))}
              ${kpiCard('Comissão Gerada', fmtBRL(totals.commission))}
              ${kpiCard('Conversão', fmtPct(conversionPct), `${generated} cotações`)}
            </tr>
            <tr>
              ${kpiCard('Seguro Novo', novo.count, fmtBRL(novo.premium))}
              ${kpiCard('Renovação', renovacao.count, fmtBRL(renovacao.premium))}
              ${kpiCard('Cotações Geradas', generated)}
              ${kpiCard('Ticket Médio', fmtBRL(rows.length ? totals.premium / rows.length : 0))}
            </tr>
          </table>
        </td></tr>

        <tr><td style="padding:16px 4px 8px;color:#1b202c;font-family:'Space Grotesk',Arial,sans-serif;font-size:15px;font-weight:700;">Fechamentos da semana</td></tr>
        <tr><td style="padding:0 4px;">${tableHtml}</td></tr>

        <tr><td style="padding:22px 4px 8px;">
          <a href="${appUrl}" style="display:inline-block;background:#0f69fa;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;font-family:Inter,Arial,sans-serif;padding:13px 26px;border-radius:14px;">Abrir Wallerius App</a>
        </td></tr>
        <tr><td style="padding:4px 4px 28px;color:#606c80;font-size:11px;font-family:Inter,Arial,sans-serif;">Relatório automático enviado para ${RECIPIENT}.</td></tr>
      </table>
    </td></tr>
  </table></body></html>`;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));
    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const dryRun = payload?.args?.dry_run === true;

    const nowMs = Date.now();
    const { startMs, endMs } = lastWeekRange(nowMs);

    const quotes = await base44.asServiceRole.entities.Quote.list('-created_date', 500);

    // Cotações geradas (criadas) na semana — todos os status.
    const generated = (quotes || []).filter((q) => {
      const t = new Date(q.created_date).getTime();
      return t >= startMs && t <= endMs;
    });

    // Fechamentos efetivados na semana (medidos pela data de efetivação).
    const closed = (quotes || []).filter((q) => {
      if (q.status !== 'negocio_efetivado') return false;
      const ref = q.effectuated_at || q.closing_coverage_start;
      const t = ref ? new Date(ref).getTime() : 0;
      return t >= startMs && t <= endMs;
    });

    const rows = closed.map((q) => {
      const closing = q.closing || {};
      return {
        client_name: q.client_name || closing.client_name || '—',
        insurer: closing.insurer || q.closed_insurer || q.insurer || '—',
        total_premium: Number(closing.total_premium ?? q.total_premium ?? 0),
        commission_rate_worked: q.commission_rate_worked,
        worked_commission: Number(q.worked_commission ?? 0),
        origem: q.origem || 'novo_negocio',
      };
    }).sort((a, b) => (b.total_premium || 0) - (a.total_premium || 0));

    const totals = rows.reduce((acc, r) => {
      acc.premium += r.total_premium || 0;
      acc.commission += r.worked_commission || 0;
      return acc;
    }, { premium: 0, commission: 0 });

    const novo = rows.reduce((acc, r) => r.origem !== 'renovacao_carteira'
      ? { count: acc.count + 1, premium: acc.premium + (r.total_premium || 0) } : acc, { count: 0, premium: 0 });
    const renovacao = rows.reduce((acc, r) => r.origem === 'renovacao_carteira'
      ? { count: acc.count + 1, premium: acc.premium + (r.total_premium || 0) } : acc, { count: 0, premium: 0 });

    const conversionPct = generated.length ? (closed.length / generated.length) * 100 : 0;

    const html = buildHtml({
      periodLabel: { startMs, endMs },
      rows, totals, generated: generated.length, conversionPct, novo, renovacao, nowMs,
    });

    const periodLabel = `${fmtBrDate(startMs)} a ${fmtBrDate(endMs)}`;
    const subject = `Relatório Semanal de Fechamentos — ${periodLabel} (${rows.length} fechamento${rows.length === 1 ? '' : 's'})`;

    let emailed = 0;
    if (!dryRun) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: RECIPIENT, subject, html,
          text: `Relatório Semanal de Fechamentos (${periodLabel}). Fechamentos: ${rows.length}. Premio total: ${fmtBRL(totals.premium)}. Comissao gerada: ${fmtBRL(totals.commission)}. Cotacoes geradas: ${generated.length}. Conversao: ${fmtPct(conversionPct)}. Seguro novo: ${novo.count} (${fmtBRL(novo.premium)}). Renovacao: ${renovacao.count} (${fmtBRL(renovacao.premium)}).`,
        });
        emailed = 1;
      } catch (e) {
        return Response.json({ error: `Falha ao enviar e-mail: ${e.message || e}` }, { status: 500 });
      }
    }

    return Response.json({
      success: true,
      dry_run: dryRun,
      period: periodLabel,
      generated_at_brasilia: fmtBrDateTime(nowMs),
      closings_count: rows.length,
      total_premium: totals.premium,
      total_commission: totals.commission,
      quotes_generated: generated.length,
      conversion_pct: conversionPct,
      novo: novo,
      renovacao: renovacao,
      recipient: dryRun ? null : RECIPIENT,
      emailed: emailed,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});