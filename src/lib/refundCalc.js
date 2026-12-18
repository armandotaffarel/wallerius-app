// Cálculo do endosso de restituição de prêmio: devolve ao segurado a parte do
// prêmio referente ao período em que o risco deixou de existir (cancelamento,
// redução ou endosso com devolução) e estorna do vendedor responsável a
// comissão na mesma proporção — quem devolve prêmio devolve comissão.
//
// Nunca altera o fechamento original: apenas emite os deltas (com sinal) que
// serão gravados como uma PolicyMovement, igual ao cancelamento.

export const round = (v) => Math.round((Number(v) || 0) * 100) / 100;

const clamp = (v, min, max) => Math.min(max, Math.max(min, Number(v) || 0));

// Dias de vigência com contagem INCLUSIVA (01/01 a 31/12 = 365 dias).
const dayCount = (startISO, endISO) => {
  if (!startISO || !endISO) return 0;
  const a = new Date(`${startISO}T00:00:00`);
  const b = new Date(`${endISO}T00:00:00`);
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0;
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000) + 1);
};

export const REFUND_RULES = {
  pro_rata_restante: "Período restante (proporcional)",
  pro_rata_parcela: "Prorrata por parcelas",
  manual_factor: "Fator manual (%)",
};

export function calcRefund(input) {
  const rule = REFUND_RULES[input.rule] ? input.rule : "pro_rata_restante";
  const total_premium = Number(input.total_premium) || 0;
  const net_premium = Number(input.net_premium) || total_premium;
  const commission_rate = Number(input.commission_rate) || 0;
  const commission_value =
    Number(input.commission_value) > 0
      ? Number(input.commission_value)
      : round(net_premium * (commission_rate / 100));

  const N = Math.max(1, Number(input.total_installments) || 1);
  const K = clamp(input.paid_installments, 0, N);

  // Sem vigência informada não há como apurar o período restante: o fator fica
  // zerado (nada é restituído) até o operador informar as datas ou outra regra.
  const total_days = dayCount(input.start_date, input.end_date);
  const elapsed_days = total_days > 0 ? clamp(dayCount(input.start_date, input.refund_date), 0, total_days) : 0;
  const remaining_days = Math.max(0, total_days - elapsed_days);

  let factor;
  if (rule === "manual_factor") factor = clamp(input.manual_factor, 0, 1);
  else if (rule === "pro_rata_parcela") factor = (N - K) / N;
  else factor = total_days > 0 ? remaining_days / total_days : 0;

  const premium_refund = round(total_premium * factor);
  const commission_refund = round(commission_value * factor);

  return {
    rule,
    total_premium,
    commission_value,
    total_days,
    elapsed_days,
    remaining_days,
    total_installments: N,
    paid_installments: K,
    factor,
    factor_pct: Math.round(factor * 10000) / 100,
    premium_refund,
    commission_refund,
    // Deltas sempre negativos: reduzem prêmio vigente e comissão prevista.
    premium_delta: -premium_refund,
    commission_delta: -commission_refund,
  };
}