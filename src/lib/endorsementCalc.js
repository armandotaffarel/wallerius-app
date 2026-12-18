// Cálculo do endosso conforme o padrão financeiro das seguradoras: o operador
// informa apenas o valor a ADICIONAR ou a RESTITUIR e o sistema aplica a
// variação no prêmio vigente e na comissão prevista.
//
// A comissão acompanha a variação do prêmio: adição de R$ 300,00 numa apólice
// com 20% acrescenta R$ 60,00 de comissão; restituição de R$ 300,00 estorna
// R$ 60,00. O prêmio original da apólice nunca é sobrescrito — o endosso apenas
// emite os deltas gravados como PolicyMovement, que o financeiro, o dashboard e
// os relatórios somam ou reduzem automaticamente.

export const round = (v) => Math.round((Number(v) || 0) * 100) / 100;

// Efeito financeiro do endosso, escolhido pelo operador.
export const FINANCIAL_EFFECTS = [
  { value: "adicao", label: "Adição de prêmio" },
  { value: "restituicao", label: "Restituição de prêmio" },
  { value: "sem_alteracao", label: "Sem alteração" },
];

// Tipos de endosso que a seguradora emite. `financial: false` são os que
// normalmente não movimentam prêmio (substituição de bem, troca de condutor,
// correção de cadastro), mas continuam registrados na apólice.
export const ENDORSEMENT_TYPES = [
  { value: "substituicao_bem", label: "Substituição de veículo / bem segurado", financial: false },
  { value: "troca_condutor", label: "Troca de condutor / beneficiário", financial: false },
  { value: "correcao_dados", label: "Correção de dados cadastrais", financial: false },
  { value: "inclusao_cobertura", label: "Inclusão de cobertura", financial: true },
  { value: "exclusao_cobertura", label: "Exclusão de cobertura", financial: true },
  { value: "alteracao_is", label: "Alteração de importância segurada (LMI)", financial: true },
  { value: "alteracao_vigencia", label: "Alteração de vigência", financial: true },
  { value: "reducao_premio", label: "Redução de prêmio (restituição)", financial: true },
  { value: "cancelamento_parcial", label: "Cancelamento parcial", financial: true },
  { value: "cancelamento_total", label: "Cancelamento total", financial: true },
  { value: "outro", label: "Outro endosso", financial: true },
];

export const endorsementTypeLabel = (value) =>
  ENDORSEMENT_TYPES.find((t) => t.value === value)?.label || "Endosso";

// Taxa de comissão da apólice; quando não registrada, é derivada do valor de
// comissão já calculado no fechamento.
export function commissionRateOf(policy) {
  const rate = Number(policy?.commission_rate) || 0;
  if (rate > 0) return rate;
  const base = Number(policy?.net_premium || policy?.premium) || 0;
  const value = Number(policy?.commission_value) || 0;
  if (base > 0 && value > 0) return Math.round((value / base) * 10000) / 100;
  return 0;
}

// effect: "adicao" | "restituicao" | "sem_alteracao"
// amount: valor informado pelo operador (sempre positivo)
export function calcEndorsement({ current_premium, effect, amount, commission_rate }) {
  const current = round(current_premium);
  const value = Math.abs(round(amount));
  const signed = effect === "adicao" ? value : effect === "restituicao" ? -value : 0;
  const rate = Number(commission_rate) || 0;

  const premium_delta = round(signed);
  const commission_delta = round(premium_delta * (rate / 100));

  return {
    effect: effect || "sem_alteracao",
    current_premium: current,
    informed_amount: value,
    new_premium: round(current + premium_delta),
    commission_rate: rate,
    premium_delta,
    commission_delta,
    premium_refund: premium_delta < 0 ? Math.abs(premium_delta) : 0,
    premium_charge: premium_delta > 0 ? premium_delta : 0,
    commission_refund: commission_delta < 0 ? Math.abs(commission_delta) : 0,
    commission_charge: commission_delta > 0 ? commission_delta : 0,
    exceeds_premium: premium_delta < 0 && Math.abs(premium_delta) > current,
  };
}

// Tipo da movimentação gravada na apólice, conforme o efeito financeiro.
// O dashboard, o financeiro e os relatórios somam `endosso_aumento` e reduzem
// `endosso_restituicao` (e cancelamentos) no prêmio vigente e na comissão.
export function movementTypeFor(premium_delta, endorsement_type) {
  if (endorsement_type === "cancelamento_total") return "cancelamento_solicitado";
  if (Number(premium_delta) > 0) return "endosso_aumento";
  if (Number(premium_delta) < 0) return "endosso_restituicao";
  return "endosso_sem_alteracao";
}