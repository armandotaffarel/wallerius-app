// Regra-padrão de cancelamento pós-emissão (cancelamento por solicitação do
// segurado ou por inadimplência). Calcula, a partir do fechamento (vigência,
// total de parcelas e parcelas pagas), o prêmio retido pela seguradora, o
// valor devolvido ao segurado e o ajuste de comissão que o corretor precisa
// retornar — tudo de forma algébrica (com sinal), pronto para empilhar como
// uma PolicyMovement.
//
// Princípios (fonte única de verdade, alinhada a postEmission.js):
//  * Nunca altera os valores originais fechados — apenas emite deltas.
//  * Comissão é sempre prêmio líquido × taxa — e a mesma proporção `f` que
//    reduz o prêmio vigente reduz a comissão prevista.
//  * Cancelamento por SOLICITAÇÃO: seguradora retém o prêmio "pro-rata
//    temporária" (tempo decorrido / tempo total da vigência) e devolve ao
//    segurado o que ele pagou além do retido.
//  * Cancelamento por INADIMPLÊNCIA: seguradora retém integralmente o que
//    foi pago (sem devolução ao segurado). Comissão é proporcional ao pago.
//
// Em ambos os casos o restante de parcelas (não pagas) é cancelado na agenda
// e na previsão de comissão — já que nunca serão debitadas/cobradas.

export const round = (v) => Math.round((Number(v) || 0) * 100) / 100;

// Diferença em DIAS entre duas datas (vigência -> cancelamento). Pro-rata
// temporária SUSEP é dia-a-dia: f = dias_decorridos / dias_total_vigência.
// Contagem INCLUSIVA (+1 dia): uma vigência 01/01 a 31/12 conta 365 dias
// (não 364), alinhado à convenção SUSEP/seguradoras para prorrata temporária.
const daysBetween = (startISO, endISO) => {
  if (!startISO || !endISO) return 0;
  const a = new Date(`${startISO}T00:00:00`);
  const b = new Date(`${endISO}T00:00:00`);
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0;
  const ms = b.getTime() - a.getTime();
  return Math.max(0, Math.round(ms / 86400000) + 1);
};

// Quantos meses completos de vigência (apenas para exibição no resumo).
const monthsBetween = (startISO, endISO) => {
  if (!startISO || !endISO) return 0;
  const a = new Date(`${startISO}T00:00:00`);
  const b = new Date(`${endISO}T00:00:00`);
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0;
  const months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  return Math.max(0, months);
};

// Fator de retenção (0..1) — proporção do prêmio total que a seguradora retém.
const retentionFactor = (params) => {
  const { method, reason_type, total_installments, paid_installments, start_date, cancellation_date, manual_factor } = params;
  // Fator manual (seguradora envia fator próprio via endosso): usamos direto.
  if (typeof manual_factor === "number" && !isNaN(manual_factor)) {
    return Math.max(0, Math.min(1, manual_factor));
  }
  // Prorrata por parcelas EXPLÍCITA: sempre K/N, independente de datas ou motivo.
  if (method === "pro_rata_parcela") {
    const t = Math.max(1, Number(total_installments) || 1);
    const k = Math.max(0, Math.min(t, Number(paid_installments) || 0));
    return k / t;
  }
  // Inadimplência com método automático (não forçou prorrata temporal): retém
  // tudo que foi pago (f = pago / total de parcelas).
  if (reason_type === "inadimplencia" && method !== "pro_rata_temporal") {
    const t = Math.max(1, Number(total_installments) || 1);
    const k = Math.max(0, Math.min(t, Number(paid_installments) || 0));
    return k / t;
  }
  // Solicitação (prorrata temporal): dia-a-dia. Se faltar vigência ou data de
  // cancelamento, cai no prorrata por parcelas como fallback.
  if (!start_date || !cancellation_date || !params.end_date) {
    const t = Math.max(1, Number(total_installments) || 1);
    const k = Math.max(0, Math.min(t, Number(paid_installments) || 0));
    return k / t;
  }
  const t_total = totalValidityDays(params);
  const t_elapsed = daysBetween(start_date, cancellation_date);
  if (t_total <= 0) return 0;
  return Math.max(0, Math.min(1, t_elapsed / t_total));
};

// Total de DIAS da vigência (365 por padrão se não informado). Usado no fator
// de retenção pro-rata temporária.
const totalValidityDays = (params) => {
  const { start_date, end_date } = params;
  if (!start_date || !end_date) return 365;
  const d = daysBetween(start_date, end_date);
  return d > 0 ? d : 365;
};

// Total de meses da vigência para EXIBIÇÃO no resumo (12 por padrão).
const totalValidityMonths = (params) => {
  const { start_date, end_date, total_months } = params;
  if (Number(total_months) > 0) return Number(total_months);
  if (!start_date || !end_date) return 12;
  const m = monthsBetween(start_date, end_date);
  return m > 0 ? m : 12;
};

// Núcleo da regra de cancelamento.
export function calcCancellation(input) {
  const reason_type = input.reason_type === "inadimplencia" ? "inadimplencia" : "solicitado";
  const method = input.method || (reason_type === "inadimplencia" ? "pro_rata_parcela" : "pro_rata_temporal");

  const total_premium = Number(input.total_premium) || 0;
  const net_premium = Number(input.net_premium) || total_premium;
  const commission_rate = Number(input.commission_rate) || 0;
  const commission_value =
    Number(input.commission_value) && input.commission_value > 0
      ? Number(input.commission_value)
      : round(net_premium * (commission_rate / 100));

  const N = Math.max(1, Number(input.total_installments) || 1);
  const K = Math.max(0, Math.min(N, Number(input.paid_installments) || 0));
  const parcela = round(total_premium / N);
  const paid_amount = round(parcela * K);

  const ctx = {
    method,
    reason_type,
    total_installments: N,
    paid_installments: K,
    start_date: input.start_date,
    end_date: input.end_date,
    cancellation_date: input.cancellation_date || input.effect_date,
    total_months: input.total_months,
    manual_factor: input.manual_factor,
  };
  const f = retentionFactor(ctx);
  const validity_months = totalValidityMonths(ctx);
  const validity_days = totalValidityDays(ctx);
  const elapsed_days = daysBetween(input.start_date, input.cancellation_date || input.effect_date);
  const elapsed_months = monthsBetween(input.start_date, input.cancellation_date || input.effect_date);

  const premium_earned = round(total_premium * f);
  const premium_returned_to_insured =
    reason_type === "inadimplencia"
      ? 0
      : round(Math.max(0, paid_amount - premium_earned));
  const premium_delta = -round(total_premium - premium_earned);
  const commission_retained = round(commission_value * f);
  const commission_returned_to_insurer = round(commission_value - commission_retained);
  const commission_delta = -commission_returned_to_insurer;
  const future_installments_cancelled = N - K;

  return {
    method,
    reason_type,
    total_premium,
    net_premium,
    commission_value,
    total_installments: N,
    paid_installments: K,
    parcela,
    paid_amount,
    validity_months,
    elapsed_months,
    retention_factor: round(f * 100) / 100,
    premium_earned,
    premium_returned_to_insured,
    premium_delta,
    commission_retained,
    commission_returned_to_insurer,
    commission_delta,
    future_installments_cancelled,
    // nº da próxima parcela a cancelar na agenda (K+1 .. N)
    cancel_from_installment: Math.min(N, K + 1),
    // Resumo amigável para exibir no formulário
    summary: {
      retido_seguradora: `R$ ${premium_earned.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      devolvido_segurado: `R$ ${premium_returned_to_insured.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      comissao_retencao: `R$ ${commission_retained.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      comissao_devolucao: `R$ ${commission_returned_to_insurer.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      fator_retencao: `${Math.round(f * 100)}%`,
    },
  };
}