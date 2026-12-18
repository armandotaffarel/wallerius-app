// Núcleo de cálculo do módulo Pós-Emissão. Fonte única de verdade para
// produção, vigência, comissões e repasses — nunca sobrescreve o fechamento
// original; todo ajuste entra como movimentação/lancamento vinculado à apólice.
//
// Princípio: o valor fechado original (net_premium * commission_rate) é imutável
// e sempre é calculado a partir da Apólice. Mudanças pós-emissão (endossos,
// cancelamentos, estornos) são somadas/algebricamente sobre a comissão prevista
// e sobre a comissão realizada, sem apagar histórico.

export const MOVEMENT_TYPES = {
  emissao: { label: "Emissão", direction: "positivo" },
  endosso_aumento: { label: "Endosso de aumento", direction: "positivo" },
  endosso_reducao: { label: "Endosso de redução", direction: "negativo" },
  endosso_restituicao: { label: "Endosso de restituição", direction: "negativo" },
  endosso_sem_alteracao: { label: "Endosso sem alteração de prêmio", direction: "positivo" },
  alteracao_comissao: { label: "Alteração de comissão", direction: "positivo" },
  cancelamento_solicitado: { label: "Cancelamento (solicitação)", direction: "negativo" },
  cancelamento_inadimplencia: { label: "Cancelamento (inadimplência)", direction: "negativo" },
  reativacao: { label: "Reativação", direction: "positivo" },
  estorno: { label: "Estorno", direction: "negativo" },
  regularizacao: { label: "Regularização", direction: "positivo" },
  encerramento: { label: "Encerramento", direction: "negativo" },
  renovacao: { label: "Renovação", direction: "positivo" }
};

export const round = (v) => Math.round((Number(v) || 0) * 100) / 100;

export const fmtBRL = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("pt-BR") : "-");

// Comissão original prevista = prêmio líquido x % de comissão (sempre da apólice).
export const originalCommission = (policy) =>
  round((Number(policy?.net_premium || policy?.premium) || 0) * ((Number(policy?.commission_rate) || 0) / 100));

// Prêmio original fechado (líquido e total) — sempre da apólice, imutável.
export const originalNetPremium = (policy) => round(Number(policy?.net_premium || policy?.premium) || 0);
export const originalTotalPremium = (policy) => round(Number(policy?.premium) || 0);

// Soma algébrica das movimentações ativas (não canceladas logicamente) por tipo.
const sumMovements = (movements, types, field = "commission_delta") =>
  round((movements || [])
    .filter((m) => !m.is_canceled && types.includes(m.type))
    .reduce((s, m) => s + Number(m[field] || 0), 0));

// Comissão prevista atualizada = original (emissão) + variações algébricas dos
// endossos/cancelamentos/reativações. commission_delta é COM SINAL (positivo para
// aumentos, negativo para reduções/cancelamentos) — então basta somar.
export const predictedUpdatedCommission = (policy, movements) => {
  const original = originalCommission(policy);
  if (!movements || movements.length === 0) return original;
  const increases = sumMovements(movements, ["endosso_aumento", "endosso_sem_alteracao", "alteracao_comissao", "reativacao", "regularizacao", "renovacao"]);
  // Estorno não altera a previsão — só corrige o realizado (crédito - estorno).
  const decreases = sumMovements(movements, ["endosso_reducao", "endosso_restituicao", "cancelamento_solicitado", "cancelamento_inadimplencia", "encerramento"]);
  return round(original + increases + decreases);
};

// Prêmio vigente atualizado = original + variações algébricas (premium_delta com sinal).
export const vigenteNetPremium = (policy, movements) => {
  const original = originalNetPremium(policy);
  if (!movements || movements.length === 0) return original;
  const increases = sumMovements(movements, ["endosso_aumento", "endosso_sem_alteracao", "reativacao", "regularizacao", "renovacao"], "premium_delta");
  const decreases = sumMovements(movements, ["endosso_reducao", "endosso_restituicao", "cancelamento_solicitado", "cancelamento_inadimplencia", "encerramento"], "premium_delta");
  return round(original + increases + decreases);
};

// Recebida = soma de créditos conciliados APROVADOS (caixa efetivamente entrou).
export const commissionReceived = (conciliations) =>
  round((conciliations || [])
    .filter((c) => c.approved && (c.status === "aprovado" || c.status === "conciliado_manual" || c.status === "conciliado_automatico") && c.type === "credito")
    .reduce((s, c) => s + Number(c.value || 0), 0));

// Estornada = soma de estornos conciliados APROVADOS.
export const commissionRefunded = (conciliations) =>
  round((conciliations || [])
    .filter((c) => c.approved && (c.status === "aprovado" || c.status === "conciliado_manual" || c.status === "conciliado_automatico") && c.type === "estorno")
    .reduce((s, c) => s + Number(c.value || 0), 0));

// Impostos sobre lançamentos aprovados.
export const taxesPaid = (conciliations) =>
  round((conciliations || [])
    .filter((c) => c.approved && (c.status === "aprovado" || c.status === "conciliado_manual" || c.status === "conciliado_automatico"))
    .reduce((s, c) => s + Number(c.tax_value || 0), 0));

// Bruta realizada = créditos - estornos (aprovados).
export const grossRealized = (conciliations) =>
  round(commissionReceived(conciliations) - commissionRefunded(conciliations));

// Líquida realizada = bruta - impostos.
export const netRealized = (conciliations) =>
  round(grossRealized(conciliations) - taxesPaid(conciliations));

// Saldo previsto a receber = prevista atualizada - recebida (não líquida de estorno:
// estorno não cria "a receber", cria ajuste de repasse).
export const saldoAReceber = (policy, movements, conciliations) =>
  round(predictedUpdatedCommission(policy, movements) - commissionReceived(conciliations));

// Status da apólice derivado: prioriza o último movimento de cancelamento/
// reativação/encerramento; senão conserva o status cadastrado na Policy.
export const computeApolicyStatus = (policy, movements) => {
  const active = (movements || []).filter((m) => !m.is_canceled);
  const latest = active
    .filter((m) => ["cancelamento_solicitado", "cancelamento_inadimplencia", "reativacao", "encerramento"].includes(m.type))
    .sort((a, b) => (b.record_date || "").localeCompare(a.record_date || ""))[0];
  if (latest?.type === "encerramento") return "encerrada";
  if (latest?.type === "reativacao") return "reativada";
  if (latest?.type === "cancelamento_solicitado") return "cancelada_por_solicitacao";
  if (latest?.type === "cancelamento_inadimplencia") return "cancelada_por_inadimplencia";
  return policy?.status || "pending";
};

// Repasse: regra aplicável (mais específica primeiro) por revenda/vendedor/ramo/seguradora.
export const resolvePassThroughRule = (rules, { reseller_id, salesperson_email, insurance_line, insurer }) => {
  if (!rules || rules.length === 0) return null;
  const active = rules.filter((r) => r.active);
  const tryMatch = (scope_type, scope_ref) =>
    active.find((r) => r.scope_type === scope_type && (r.scope_ref || "") === (scope_ref || ""));
  return (
    active.find((r) => r.scope_type === "vendedor" && r.partner_email === salesperson_email) ||
    tryMatch("revenda", reseller_id) ||
    tryMatch("ramo", insurance_line) ||
    tryMatch("seguradora", insurer) ||
    active.find((r) => r.scope_type === "global") ||
    null
  );
};

// Repasse liberado acumulado e pago acumulado por apólice.
export const accumulatedPassThrough = (passThroughs) => {
  const released = round((passThroughs || []).reduce((s, p) => s + Number(p.released_value || 0), 0));
  const paid = round((passThroughs || []).reduce((s, p) => s + Number(p.paid_value || 0), 0));
  const advance = round((passThroughs || []).reduce((s, p) => s + Number(p.advance_value || 0), 0));
  const negative = round((passThroughs || []).reduce((s, p) => s + Number(p.negative_balance || 0), 0));
  return { released, paid, advance, negative, available: round(released - paid - advance) };
};

// Geração da agenda de parcelas estimadas a partir do fechamento.
export const generateSchedule = ({ totalCommission, installments, startDate, dueDay }) => {
  const n = Math.max(1, Math.floor(Number(installments) || 1));
  const per = round((Number(totalCommission) || 0) / n);
  const base = startDate ? new Date(`${startDate}T00:00:00`) : new Date();
  const day = Number(dueDay) || base.getDate();
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(base.getFullYear(), base.getMonth() + i, Math.min(day, 28));
    const iso = d.toISOString().slice(0, 10);
    out.push({
      installment_number: i + 1,
      due_date: iso,
      competence: iso.slice(0, 7),
      expected_value: per,
      received_value: 0,
      status: i === 0 ? "a_vencer" : "prevista"
    });
  }
  return out;
};

// Painel consolidado resumo da apólice (usado na aba Resumo e na listagem).
export const buildSummary = (policy, movements = [], schedule = [], conciliations = [], passThroughs = []) => {
  const original = originalCommission(policy);
  const predicted = predictedUpdatedCommission(policy, movements);
  const received = commissionReceived(conciliations);
  const refunded = commissionRefunded(conciliations);
  const taxes = taxesPaid(conciliations);
  const bruta = grossRealized(conciliations);
  const liquida = netRealized(conciliations);
  const saldo = saldoAReceber(policy, movements, conciliations);
  const premOriginal = originalNetPremium(policy);
  const premVigente = vigenteNetPremium(policy, movements);
  const pass = accumulatedPassThrough(passThroughs);
  return {
    premio_original: premOriginal,
    premio_vigente: premVigente,
    comissao_original: original,
    comissao_prevista_atualizada: predicted,
    comissao_recebida: received,
    comissao_estornada: refunded,
    impostos: taxes,
    comissao_bruta_realizada: bruta,
    comissao_liquida_realizada: liquida,
    saldo_a_receber: saldo,
    repasse_liberado: pass.released,
    repasse_pago: pass.paid,
    adiantamento: pass.advance,
    repasse_disponivel: pass.available,
    saldo_negativo: pass.negative,
    status_apolice: computeApolicyStatus(policy, movements),
    schedule_received: schedule.reduce((s, p) => s + Number(p.received_value || 0), 0),
    schedule_expected_active: schedule.filter((p) => !["cancelada", "estornada"].includes(p.status)).reduce((s, p) => s + Number(p.expected_value || 0), 0)
  };
};

// Atualiza status das parcelas 6..12 para 'cancelada' quando há cancelamento —
// retorna mutações a aplicar (installment_number -> novo status). Chamado na
// ação de cancelamento para refletir a previsão.
export const parcelasToCancel = (schedule, fromInstallment) =>
  schedule.filter((p) => p.installment_number >= fromInstallment && !["recebida", "parcialmente_recebida"].includes(p.status)).map((p) => p.installment_number);