// Cálculo do endosso conforme o padrão financeiro das seguradoras: a comissão
// acompanha a variação do prêmio. Se o prêmio cai R$ 300,00 numa apólice com
// 20% de comissão, a corretora estorna R$ 60,00 (20% × 300). Se o prêmio sobe,
// a comissão é acrescida na mesma proporção.
//
// O prêmio atual vem da apólice (nunca é sobrescrito): o endosso apenas emite os
// deltas que serão gravados como uma PolicyMovement.

export const round = (v) => Math.round((Number(v) || 0) * 100) / 100;

// Todos os endossos que a seguradora emite. `financial: false` são os que
// normalmente não movimentam prêmio (substituição de bem, troca de condutor,
// correção de cadastro), mas continuam sendo registrados na apólice.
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

export function calcEndorsement({ current_premium, new_premium, commission_rate }) {
  const current = round(current_premium);
  const next = round(new_premium);
  const rate = Number(commission_rate) || 0;

  const premium_delta = round(next - current);
  const commission_delta = round(premium_delta * (rate / 100));

  return {
    current_premium: current,
    new_premium: next,
    commission_rate: rate,
    premium_delta,
    commission_delta,
    premium_refund: premium_delta < 0 ? Math.abs(premium_delta) : 0,
    premium_charge: premium_delta > 0 ? premium_delta : 0,
    commission_refund: commission_delta < 0 ? Math.abs(commission_delta) : 0,
    commission_charge: commission_delta > 0 ? commission_delta : 0,
  };
}

// Tipo da movimentação gravada na apólice, conforme o efeito financeiro.
export function movementTypeFor(premium_delta, endorsement_type) {
  if (endorsement_type === "cancelamento_total") return "cancelamento_solicitado";
  if (Number(premium_delta) > 0) return "endosso_aumento";
  if (Number(premium_delta) < 0) return "endosso_restituicao";
  return "endosso_sem_alteracao";
}