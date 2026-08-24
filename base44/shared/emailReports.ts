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