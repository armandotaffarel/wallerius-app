// Utilitário central de validação de datas e valores financeiros.
// Usado pelo modal de oportunidade (CRM) e pelo Registro de Fechamento.

const pad = (n) => String(n).padStart(2, "0");

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// "Data de retorno" no CRM — opcional, mas se preenchida não pode ser no passado.
// Um vendedor que agenda retorno para uma data já ultrapassada indica erro de
// cadastro e gera relatórios e alertas em datas erradas.
export const validateNextFollowup = (dateStr) => {
  if (!dateStr) return null;
  if (dateStr < todayISO()) {
    return "A data de retorno não pode ser no passado. Escolha uma data de hoje ou futura.";
  }
  return null;
};

// "Início de vigência" do fechamento — obrigatória. Se for muito antiga ou muito
// no futuro, é quase certamente erro de digitação e provoca erro na mensuração
// mensal do dashboard; bloqueamos o salvamento nesses extremos.
export const validateCoverageStart = (dateStr) => {
  if (!dateStr) return "Informe a Data de Início de Vigência.";
  const date = new Date(dateStr + "T00:00:00");
  if (Number.isNaN(date.getTime())) return "Data de vigência inválida.";
  const today = new Date(todayISO() + "T00:00:00");
  const daysDiff = Math.round((date - today) / (1000 * 60 * 60 * 24));
  if (daysDiff < -365) {
    return `Data de vigência está mais de 1 ano no passado. Confira e ajuste a data antes de salvar.`;
  }
  if (daysDiff > 90) {
    return `Data de vigência está mais de 90 dias no futuro. Confira e ajuste a data antes de salvar.`;
  }
  return null;
};

// Garantia de valores financeiros coerentes — prêmio total >= prêmio líquido.
// Prêmio líquido maior que total indica erro de digitação na taxa/percentual.
export const validatePremiumConsistency = (netPremium, totalPremium) => {
  const net = Number(netPremium);
  const total = Number(totalPremium);
  if (!Number.isFinite(net) || !Number.isFinite(total)) return null;
  if (net <= 0) return "Prêmio líquido deve ser maior que zero.";
  if (total <= 0) return "Prêmio total deve ser maior que zero.";
  if (total < net) return "Prêmio Total não pode ser menor que o Prêmio Líquido.";
  return null;
};

// Validar taxa de comissão — entre 0 e 100%.
export const validateCommissionRate = (rateStr) => {
  if (rateStr === "" || rateStr === null || rateStr === undefined) return null;
  const num = Number(rateStr);
  if (!Number.isFinite(num)) return "Taxa de comissão inválida.";
  if (num < 0) return "Taxa de comissão não pode ser negativa.";
  if (num > 100) return "Taxa de comissão não pode ser maior que 100%.";
  return null;
};