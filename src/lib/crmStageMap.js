// Estágios do CRM — convivência dos valores antigos e novos.
//
// Valores antigos (lead, contact, proposal, negotiation, won, lost, renewal)
// continuam válidos nos registros existentes; o frontend mapeia antigo→novo
// na exibição, sem regravar dados históricos.
//
// O novo funil de 10 etapas (lead_identificado ... perdido) é a sequência
// canônica usada na aba Pipeline.

export const CRM_STAGES_NEW = [
  { id: "lead_identificado", label: "Lead identificado", color: "hsl(215 20% 55%)" },
  { id: "contato_efetivo", label: "Contato efetivo", color: "hsl(205 70% 45%)" },
  { id: "diagnostico_risco", label: "Diagnóstico do risco", color: "hsl(38 92% 50%)" },
  { id: "aguardando_dados", label: "Aguardando dados", color: "hsl(25 95% 55%)" },
  { id: "pronto_para_cotar", label: "Pronto para cotar", color: "hsl(263 70% 56%)" },
  { id: "em_cotacao", label: "Em cotação", color: "hsl(217 96% 52%)" },
  { id: "proposta_apresentada", label: "Proposta apresentada", color: "hsl(152 71% 40%)" },
  { id: "negociacao", label: "Negociação", color: "hsl(280 65% 60%)" },
  { id: "emissao", label: "Emissão", color: "hsl(116 47% 45%)" },
  { id: "perdido", label: "Perdido", color: "hsl(0 72% 51%)" },
];

// Mapeia estágios antigos → novos para exibição.
export const STAGE_LEGACY_MAP = {
  lead: "lead_identificado",
  contact: "contato_efetivo",
  proposal: "proposta_apresentada",
  negotiation: "negociacao",
  won: "emissao",
  lost: "perdido",
  renewal: "aguardando_dados",
};

// Normaliza qualquer stage (antigo ou novo) para o id novo correspondente.
export const normalizeStage = (stage) => STAGE_LEGACY_MAP[stage] || stage || "lead_identificado";

export const stageLabel = (stage) => {
  const id = normalizeStage(stage);
  return CRM_STAGES_NEW.find((s) => s.id === id)?.label || stage || "—";
};

export const stageColor = (stage) => {
  const id = normalizeStage(stage);
  return CRM_STAGES_NEW.find((s) => s.id === id)?.color || "hsl(215 20% 55%)";
};

// Mapeia status da cotação (Quote) → etapa do CRM.
export const QUOTE_STATUS_TO_CRM_STAGE = {
  cadastrando: "em_cotacao",
  aguardando_atribuicao: "em_cotacao",
  atribuida_operador: "em_cotacao",
  em_cotacao: "em_cotacao",
  em_negociacao_seguradora: "em_cotacao",
  pendencia_informacoes: "em_cotacao",
  pronta_enviar_vendedor: "proposta_apresentada",
  enviada_vendedor: "proposta_apresentada",
  proposta_apresentada: "proposta_apresentada",
  em_negociacao: "negociacao",
  revisao_solicitada: "negociacao",
  negociacao_fechada: "negociacao",
  dados_fechamento_pendente: "negociacao",
  aguardando_transmissao: "emissao",
  atribuida_transmissao: "emissao",
  em_transmissao: "emissao",
  pendencia_transmissao: "emissao",
  transmitida: "emissao",
  apolice_emitida: "emissao",
  negocio_efetivado: "emissao",
  negocio_perdido: "perdido",
  cancelada: "perdido",
};

export const crmStageFromQuoteStatus = (quoteStatus) =>
  QUOTE_STATUS_TO_CRM_STAGE[quoteStatus] || "em_cotacao";

// Checklist mínimo por ramo para avançar para "Pronto para cotar".
// true = campo obrigatório. Retorna a lista de campos faltantes.
export const REQUIRED_FIELDS_BY_RAMO = {
  rural: ["client_name", "client_cpf_cnpj", "state", "area_ha", "culture"],
  equipment: ["client_name", "client_cpf_cnpj", "state", "insured_items", "risk_description"],
  patrimonial: ["client_name", "client_cpf_cnpj", "state", "city", "risk_description"],
  fleet: ["client_name", "client_cpf_cnpj", "insured_items"],
  life: ["client_name", "client_cpf_cnpj"],
  auto: ["client_name", "client_cpf_cnpj", "insured_items"],
  liability: ["client_name", "client_cpf_cnpj", "risk_description"],
  corporate: ["client_name", "client_cpf_cnpj", "risk_description"],
  other: ["client_name", "client_cpf_cnpj"],
};

const FIELD_LABELS = {
  client_name: "Nome do cliente",
  client_cpf_cnpj: "CPF/CNPJ",
  state: "Estado (UF)",
  city: "Cidade",
  area_ha: "Área (ha)",
  culture: "Cultura",
  insured_items: "Bens a segurar",
  risk_description: "Descrição do risco",
  ramo: "Ramo de seguro",
  phone: "Telefone",
};

export const missingFieldsForReadyToQuote = (opp) => {
  const ramo = opp.ramo || opp.product || "other";
  const required = REQUIRED_FIELDS_BY_RAMO[ramo] || REQUIRED_FIELDS_BY_RAMO.other;
  return required.filter((f) => {
    const v = opp[f];
    if (Array.isArray(v)) return v.length === 0;
    return !v || String(v).trim() === "";
  });
};

export const fieldLabel = (f) => FIELD_LABELS[f] || f;