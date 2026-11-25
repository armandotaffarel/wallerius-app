// Formatação compartilhada do aviso de fechamento.
// - buildSummary: resumo em texto (notificação no app, e-mail do vendedor, WhatsApp).
// - buildCardVariables: campos do card visual (e-mail dos Masters).
// - buildWhatsAppLink: link de 1 clique com o resumo público (sem comissão).

export const APP_URL = 'https://walleriusseguros.app';

export const brl = (v) => {
  const n = Number(v || 0);
  return isNaN(n) ? String(v ?? '-') : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

export const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('pt-BR');
};

export function buildSummary(q, resellerName, includeCommission = true) {
  const dataFechamento = q.effectuated_at ? fmtDate(q.effectuated_at) : (q.closing_coverage_start ? fmtDate(q.closing_coverage_start) : '—');
  const rate = q.commission_rate_worked;
  const net = Number(q.net_premium || 0);
  const calc = (rate != null && net) ? `${brl(net)} × ${rate}% = ${brl(q.worked_commission)}` : brl(q.worked_commission || 0);
  const rawTipo = (q.closed_type || q.closing?.tipo || '').toString();
  const tipo = /ren/i.test(rawTipo) ? 'RENOVAÇÃO' : (/nov/i.test(rawTipo) ? 'NOVO' : '—');
  const lines = [
    `NOME DO SEGURADO: ${q.client_name || '—'}`,
    `SEGURADORA: ${q.closed_insurer || q.insurer || '—'}`,
    `RAMO DO SEGURO: ${q.type || '—'}`,
    `DATA DO FECHAMENTO: ${dataFechamento}`,
    `PRÊMIO TOTAL: ${brl(q.total_premium)}`,
  ];
  if (includeCommission) {
    lines.push(`COMISSÃO: ${rate != null ? rate + '%' : '—'} | Cálculo: ${calc}`);
  }
  lines.push(
    `TIPO DE SEGURO: ${tipo}`,
    `VENDEDOR: ${q.salesperson_name ? q.salesperson_name + (q.salesperson_email ? ' (' + q.salesperson_email + ')' : '') : '—'}`,
    `REVENDA: ${resellerName || '—'}`
  );
  return lines.join('\n');
}

// Datas "YYYY-MM-DD" tratadas como locais (evita deslocamento de fuso).
const parseDay = (v) => {
  if (!v) return null;
  const s = String(v).slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};
const fmtDay = (d) => (d ? d.toLocaleDateString('pt-BR') : '—');

// Vigência do fechamento: início informado (ou data do fechamento) e 12 meses.
function buildVigencia(q) {
  const start = parseDay(q.closing?.coverage_start || q.closing_coverage_start || q.effectuated_at);
  const end = parseDay(q.closing?.coverage_end) || (start ? new Date(start.getFullYear() + 1, start.getMonth(), start.getDate() - 1) : null);
  return `${fmtDay(start)} a ${fmtDay(end)}`;
}

function buildInstallments(q) {
  const count = Number(q.installments_count || 0);
  const total = Number(q.total_premium || 0);
  const method = q.payment_method ? ` · ${q.payment_method}` : '';
  if (!count) return `${brl(total)}${method}`;
  return `${count}x de ${brl(total / count)}${method}`;
}

// Campos do card visual aprovado (FechamentoCard).
export function buildCardVariables(q, waLink) {
  const rate = q.commission_rate_worked;
  const net = Number(q.net_premium || 0);
  const commissionValue = Number(q.worked_commission || 0);
  const commissionCalc = (rate != null && net)
    ? `${brl(net)} × ${rate}% = ${brl(commissionValue)}`
    : brl(commissionValue);
  const appUrl = `${APP_URL}/quote-process?id=${q.id}`;
  return {
    process_number: q.process_number || '—',
    client_name: q.client_name || '—',
    insurer: q.closed_insurer || q.insurer || '—',
    ramo: q.closed_type || q.type || '—',
    vigencia: buildVigencia(q),
    premium_total: brl(q.total_premium),
    premium_net: brl(q.net_premium),
    commission_rate: rate != null ? `${rate}%` : '—',
    commission_value: brl(commissionValue),
    commission_calc: commissionCalc,
    installments: buildInstallments(q),
    app_url: appUrl,
    wa_link: waLink || appUrl,
  };
}

// Link de 1 clique (wa.me) com o resumo público do fechamento, já preenchido.
// Com telefone do vendedor cadastrado abre o chat dele; sem telefone abre o
// WhatsApp para o Master escolher o destinatário.
export async function buildWhatsAppLink(base44, q, resellerName) {
  try {
    let norm = '';
    if (q.salesperson_email) {
      try {
        const vends = await base44.asServiceRole.entities.User.filter({ email: q.salesperson_email });
        const vphone = vends?.[0]?.phone;
        const digits = vphone ? String(vphone).replace(/\D/g, '') : '';
        norm = digits.startsWith('55') && (digits.length === 12 || digits.length === 13) ? digits
          : (digits.length === 10 || digits.length === 11) ? ('55' + digits)
          : digits.startsWith('0') ? ('55' + digits.slice(1)) : '';
      } catch (_) { /* sem telefone do vendedor — usa link sem número */ }
    }
    const firstName = (q.salesperson_name || '').split(' ')[0];
    const publicSummary = buildSummary(q, resellerName, false);
    const waText = `Olá${firstName ? ' ' + firstName : ''}! Segue o resumo do fechamento registrado (processo ${q.process_number || ''}):\n\n${publicSummary}\n\n— Wallerius Corretora de Seguros`;
    const enc = encodeURIComponent(waText);
    return norm ? `https://wa.me/${norm}?text=${enc}` : `https://wa.me/?text=${enc}`;
  } catch (_) {
    return null;
  }
}