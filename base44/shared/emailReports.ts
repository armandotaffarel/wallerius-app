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

// Relatório em HTML (formato de apresentação) — cartões de KPI + tabela dos
// fechamentos com segurado, produto, valor, comissão, vendedor, preposto e
// revenda. Usado no envio manual sob demanda para os Masters.
export function buildHtmlReport({ title, periodLabel, registered, closed, open, nowMs, resellerMap = {} }) {
  const closedPremium = closed.reduce((s, q) => s + Number(q.total_premium || 0), 0);
  const closedNet = closed.reduce((s, q) => s + Number(q.net_premium || 0), 0);
  const closedCommission = closed.reduce((s, q) => s + Number(q.worked_commission || 0), 0);
  const avgTicket = closed.length ? closedPremium / closed.length : 0;
  const conversion = registered.length ? Math.round((closed.length / registered.length) * 100) : 0;

  const ACCENTS = {
    blue:   { bg: '#EFF6FF', border: '#BFDBFE', fg: '#1E3A8A' },
    green:  { bg: '#ECFDF5', border: '#A7F3D0', fg: '#065F46' },
    amber:  { bg: '#FFFBEB', border: '#FDE68A', fg: '#92400E' },
    violet: { bg: '#F5F3FF', border: '#DDD6FE', fg: '#5B21B6' },
    slate:  { bg: '#F8FAFC', border: '#E2E8F0', fg: '#334155' },
  };

  const kpiRow = (cards) => `<table width="100%" cellpadding="0" cellspacing="0"><tr>${cards.join('')}</tr></table>`;

  const sortedClosed = [...closed].sort((a, b) => Number(b.total_premium || 0) - Number(a.total_premium || 0));
  const rowsHtml = sortedClosed.length
    ? sortedClosed.map((q) => {
        const rate = q.commission_rate_worked;
        const data = q.effectuated_at || q.closing_coverage_start;
        return `<tr>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-family:'Space Grotesk',Arial,sans-serif;font-weight:700;color:#0F172A;">${esc(q.process_number || '—')}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#1E293B;">${esc(q.client_name || '—')}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">${esc(q.type || '—')}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">${esc(q.closed_insurer || q.insurer || '—')}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:600;color:#0F172A;white-space:nowrap;">${brl(q.total_premium)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:right;color:#065F46;font-weight:600;white-space:nowrap;">${rate != null ? rate + '%' : '—'} · ${brl(q.worked_commission || 0)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">${esc(q.salesperson_name || q.salesperson_email || '—')}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">${esc(q.preposto1_vendedor_name || q.preposto2_vendedor_name || '—')}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:12px;">${esc(resellerMap[q.reseller_id] || q.preposto_revenda_name || '—')}</td>
        </tr>`;
      }).join('')
    : `<tr><td colspan="9" style="padding:20px;text-align:center;color:#64748B;font-size:13px;">Nenhum negócio fechado no período.</td></tr>`;

  const byVend = {};
  for (const q of closed) {
    const k = q.salesperson_name || q.salesperson_email || '—';
    byVend[k] = byVend[k] || { n: 0, p: 0, c: 0 };
    byVend[k].n++; byVend[k].p += Number(q.total_premium || 0); byVend[k].c += Number(q.worked_commission || 0);
  }
  const vendRows = Object.entries(byVend).sort((a, b) => b[1].p - a[1].p)
    .map(([k, v]) => `<tr>
      <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#1E293B;font-weight:500;">${esc(k)}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;text-align:center;color:#475569;">${v.n}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;text-align:right;color:#0F172A;font-weight:600;white-space:nowrap;">${brl(v.p)}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;text-align:right;color:#065F46;font-weight:600;white-space:nowrap;">${brl(v.c)}</td>
    </tr>`).join('');

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:Inter,Arial,sans-serif;color:#1E293B;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;">
    <tr><td align="center" style="padding:24px 12px;">
      <table width="680" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(15,23,42,.06);">

        <!-- Cabeçalho -->
        <tr><td style="background:linear-gradient(135deg,#0F172A,#1E3A8A);padding:28px 32px;">
          <div style="font-family:'Space Grotesk',Arial,sans-serif;font-size:22px;font-weight:700;color:#FFFFFF;letter-spacing:.02em;">${esc(title)}</div>
          <div style="font-size:13px;color:#CBD5E1;margin-top:6px;">Período: <b style="color:#FFFFFF;">${esc(periodLabel)}</b></div>
        </td></tr>

        <!-- KPIs -->
        <tr><td style="padding:24px 32px 8px;">
          ${kpiRow([
            kpiCard('Registradas', registered.length, 'cotações', ACCENTS.slate),
            kpiCard('Fechados', closed.length, `${conversion}% conversão`, ACCENTS.blue),
            kpiCard('Prêmio Total', brl(closedPremium), `Líquido ${brl(closedNet)}`, ACCENTS.amber),
            kpiCard('Comissão', brl(closedCommission), `Ticket ${brl(avgTicket)}`, ACCENTS.green),
          ])}
        </td></tr>

        <!-- Tabela de fechamentos -->
        <tr><td style="padding:16px 32px 24px;">
          <div style="font-family:'Space Grotesk',Arial,sans-serif;font-size:15px;font-weight:700;color:#0F172A;margin:8px 0 12px;">Negócios fechados (${closed.length})</div>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
            <thead><tr style="background:#F8FAFC;">
              <th align="left" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Processo</th>
              <th align="left" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Segurado</th>
              <th align="left" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Produto</th>
              <th align="left" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Seguradora</th>
              <th align="right" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Valor</th>
              <th align="right" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Comissão</th>
              <th align="left" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Vendedor</th>
              <th align="left" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Preposto</th>
              <th align="left" style="padding:10px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Revenda</th>
            </tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </td></tr>

        ${vendRows ? `<tr><td style="padding:0 32px 24px;">
          <div style="font-family:'Space Grotesk',Arial,sans-serif;font-size:15px;font-weight:700;color:#0F172A;margin:8px 0 12px;">Resumo por vendedor</div>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
            <thead><tr style="background:#F8FAFC;">
              <th align="left" style="padding:8px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Vendedor</th>
              <th align="center" style="padding:8px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Fechados</th>
              <th align="right" style="padding:8px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Prêmio</th>
              <th align="right" style="padding:8px 12px;font-size:11px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #E2E8F0;">Comissão</th>
            </tr></thead>
            <tbody>${vendRows}</tbody>
          </table>
        </td></tr>` : ''}

        <!-- Rodapé -->
        <tr><td style="padding:18px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;">
          <div style="font-size:11px;color:#64748B;">Relatório gerado em ${fmtBrDateTime(nowMs)} (horário de Brasília)</div>
          <div style="font-size:11px;color:#94A3B8;margin-top:2px;">Wallerius Corretora de Seguros</div>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body></html>`;

  return { html, closedPremium, closedNet, closedCommission, avgTicket, conversion };
}