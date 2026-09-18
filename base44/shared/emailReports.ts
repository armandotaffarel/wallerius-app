// Helpers compartilhados entre os relatórios automáticos por e-mail
// (semanal e mensal). Mantém consistência de formatação, fuso (Brasília) e
// identidade visual das mensagens.

export const TZ = 'America/Sao_Paulo';

// Brasília = UTC-3 fixo (sem horário de verão desde 2019).
export const BR_OFFSET_MS = 3 * 3600 * 1000;

export const brl = (v) => {
  const n = Number(v || 0);
  return isNaN(n) ? String(v ?? '-') : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

export const fmtBrDateTime = (ms) => new Date(ms).toLocaleString('pt-BR', { timeZone: TZ });
export const fmtBrDate = (ms, opts) => new Date(ms).toLocaleDateString('pt-BR', { timeZone: TZ, ...(opts || {}) });

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&', '<': '<', '>': '>', '"': '"', "'": '&#39;' }[c]));

// Converte (ano, mêsIdx 0-11, dia) em epoch de 00:00 horário de Brasília.
export function brasiliaMidnight(year, monthIdx, day = 1) {
  const br = new Date(Date.UTC(year, monthIdx, day)); // 00:00 UTC
  return br.getTime() + BR_OFFSET_MS; // 00:00 BR em epoch real
}

// Relatório em TEXTO PURO — mesmo formato do e-mail de fechamento (que é
// entregue com sucesso no Zimbra). HTML pesado/imagens/emoji eram barrados.
export function buildPlainReport({ title, periodLabel, registered, closed, open, nowMs, resellerMap = {} }) {
  const closedPremium = closed.reduce((s, q) => s + Number(q.total_premium || 0), 0);
  const closedNet = closed.reduce((s, q) => s + Number(q.net_premium || 0), 0);
  const closedCommission = closed.reduce((s, q) => s + Number(q.worked_commission || 0), 0);
  const avgTicket = closed.length ? closedPremium / closed.length : 0;
  const conversion = registered.length ? Math.round((closed.length / registered.length) * 100) : 0;

  const lines = [
    title,
    `PERÍODO: ${periodLabel}`,
    '',
    'RESUMO',
    `COTAÇÕES REGISTRADAS: ${registered.length}`,
    `NEGÓCIOS FECHADOS: ${closed.length} (conversão ${conversion}%)`,
    `PRÊMIO TOTAL: ${brl(closedPremium)}`,
    `PRÊMIO LÍQUIDO: ${brl(closedNet)}`,
    `COMISSÃO TRABALHADA: ${brl(closedCommission)}`,
    `TICKET MÉDIO: ${brl(avgTicket)}`,
    '',
    `NEGÓCIOS FECHADOS (${closed.length})`,
  ];

  if (!closed.length) lines.push('Nenhum negócio fechado no período.');
  [...closed]
    .sort((a, b) => Number(b.total_premium || 0) - Number(a.total_premium || 0))
    .forEach((q) => {
      const rate = q.commission_rate_worked;
      const data = q.effectuated_at || q.closing_coverage_start;
      lines.push(
        '',
        `PROCESSO: ${q.process_number || '—'}`,
        `NOME DO SEGURADO: ${q.client_name || '—'}`,
        `SEGURADORA: ${q.closed_insurer || q.insurer || '—'}`,
        `RAMO DO SEGURO: ${q.type || '—'}`,
        `DATA DO FECHAMENTO: ${data ? fmtBrDate(new Date(data).getTime()) : '—'}`,
        `PRÊMIO TOTAL: ${brl(q.total_premium)}`,
        `COMISSÃO: ${rate != null ? rate + '%' : '—'} | ${brl(q.worked_commission || 0)}`,
        `VENDEDOR: ${q.salesperson_name || q.salesperson_email || '—'}`,
        `PREPOSTO: ${q.preposto1_vendedor_name || q.preposto2_vendedor_name || '—'}`,
        `REVENDA: ${resellerMap[q.reseller_id] || q.preposto_revenda_name || q.preposto1_revenda_name || q.preposto2_revenda_name || '—'}`,
      );
    });

  const byVend = {};
  for (const q of closed) {
    const k = q.salesperson_name || q.salesperson_email || '—';
    byVend[k] = byVend[k] || { n: 0, p: 0, c: 0 };
    byVend[k].n++; byVend[k].p += Number(q.total_premium || 0); byVend[k].c += Number(q.worked_commission || 0);
  }
  if (Object.keys(byVend).length) {
    lines.push('', 'RESUMO POR VENDEDOR');
    Object.entries(byVend).sort((a, b) => b[1].p - a[1].p)
      .forEach(([k, v]) => lines.push(`${k}: ${v.n} fechado(s) | Prêmio ${brl(v.p)} | Comissão ${brl(v.c)}`));
  }

  const byIns = {};
  for (const q of closed) {
    const k = q.closed_insurer || q.insurer || '—';
    byIns[k] = byIns[k] || { n: 0, p: 0 };
    byIns[k].n++; byIns[k].p += Number(q.total_premium || 0);
  }
  if (Object.keys(byIns).length) {
    lines.push('', 'RESUMO POR SEGURADORA');
    Object.entries(byIns).sort((a, b) => b[1].p - a[1].p)
      .forEach(([k, v]) => lines.push(`${k}: ${v.n} fechado(s) | Prêmio ${brl(v.p)}`));
  }

  lines.push('', `COTAÇÕES EM ANDAMENTO (${open.length})`);
  open.slice(0, 25).forEach((q) => lines.push(`${q.process_number || '—'} | ${q.client_name || '—'} | ${q.type || '—'} | ${q.status || '—'} | ${q.salesperson_name || '—'}`));
  if (open.length > 25) lines.push(`... e mais ${open.length - 25} cotação(ões).`);

  lines.push('', `Relatório gerado em ${fmtBrDateTime(nowMs)} (horário de Brasília)`, '— Wallerius Corretora de Seguros');
  return { body: lines.join('\n'), closedPremium, closedNet, closedCommission, avgTicket, conversion };
}

// Cartão de KPI — paleta e tipografia iguais em todos os relatórios.
export const kpiCard = (label, value, sub, accent) => `
  <td style="padding:8px;vertical-align:top;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${accent.bg};border:1px solid ${accent.border};border-radius:12px;">
      <tr><td style="padding:14px 16px;">
        <div style="font-size:11px;color:${accent.fg};font-weight:600;letter-spacing:.06em;text-transform:uppercase;">${label}</div>
        <div style="font-size:24px;color:${accent.fg};font-weight:700;margin:4px 0 2px;font-family:'Space Grotesk',Arial,sans-serif;">${value}</div>
        <div style="font-size:11px;color:${accent.fg};opacity:.8;">${sub}</div>
      </td></tr>
    </table>
  </td>`;