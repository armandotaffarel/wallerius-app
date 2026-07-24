// Fonte única de verdade para o cálculo de comissão em todo o app:
// Comissão = Prêmio Líquido x (% de Comissão / 100), sempre a partir da Apólice (Policy).
// Isso garante que Fechamentos, Comissões (Dashboard/Relatórios) e Apólices fiquem sempre vinculados.
export function roundCurrency(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function policyCommissionValue(policy) {
  const netPremium = policy?.net_premium || policy?.premium || 0;
  const rate = policy?.commission_rate || 0;
  return roundCurrency(netPremium * (rate / 100));
}

export function policyMonthKey(policy) {
  return policy?.start_date ? policy.start_date.slice(0, 7) : null;
}