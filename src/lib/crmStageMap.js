// Estágios do CRM — convivência dos valores antigos e novos.
//
// Valores antigos (lead, contact, proposal, negotiation, won, lost, renewal)
// continuam válidos nos registros existentes; o frontend mapeia antigo→novo
// na exibição, sem regravar dados históricos.
//
// O novo funil de 10 etapas (lead_identificado ... perdido) é a sequência
// canônica usada na aba Pipeline.

export const CRM_STAGES_NEW = [
  { id: "lead_identificado", label: "A prospectar", color: "hsl(215 20% 55%)" },
  { id: "contato_efetivo", label: "Em contato", color: "hsl(205 70% 45%)" },
  { id: "diagnostico_risco", label: "Entender a necessidade", color: "hsl(38 92% 50%)" },
  { id: "aguardando_dados", label: "Coletar dados", color: "hsl(25 95% 55%)" },
  { id: "pronto_para_cotar", label: "Pronto para cotar", color: "hsl(263 70% 56%)" },
  { id: "em_cotacao", label: "Cotação em andamento", color: "hsl(217 96% 52%)" },
  { id: "proposta_apresentada", label: "Proposta apresentada", color: "hsl(152 71% 40%)" },
  { id: "negociacao", label: "Em negociação", color: "hsl(280 65% 60%)" },
  { id: "emissao", label: "Em emissão", color: "hsl(116 47% 45%)" },
  { id: "perdido", label: "Não fechado", color: "hsl(0 72% 51%)" },
];

// Cinco fases do funil (mantendo os identificadores e vínculos existentes).
export const STAGE_PHASES = [
  { id: "prospeccao", label: "Prospecção", stages: ["lead_identificado", "contato_efetivo"] },
  { id: "qualificacao", label: "Qualificação", stages: ["diagnostico_risco", "aguardando_dados", "pronto_para_cotar"] },
  { id: "cotacao", label: "Cotação", stages: ["em_cotacao"] },
  { id: "proposta", label: "Proposta e negociação", stages: ["proposta_apresentada", "negociacao"] },
  { id: "emissao", label: "Emissão", stages: ["emissao"] },
];

// Explicação curta de quando usar cada etapa (exibida no seletor, na ficha e nos cartões).
export const STAGE_EXPLANATIONS = {
  lead_identificado: "Contato ainda não efetivado. Identificar o responsável e iniciar a abordagem.",
  contato_efetivo: "Primeiro contato realizado. Confirmar interesse e agendar a descoberta.",
  diagnostico_risco: "Descobrir a necessidade, o risco e o seguro atual. Ainda sem dados técnicos completos.",
  aguardando_dados: "Falta uma informação ou documento para solicitar a cotação.",
  pronto_para_cotar: "Dados mínimos do ramo reunidos. Liberado para solicitar a cotação ao operacional.",
  em_cotacao: "Pedido enviado à operação. Acompanhar prazos e pendências da seguradora.",
  proposta_apresentada: "Proposta já apresentada ao cliente. Acompanhar reação e follow-up.",
  negociacao: "Cliente em análise ou contraproposta. Registrar objeções e condições.",
  emissao: "Aceite confirmado e solicitação de emissão registrada. Aguardar emissão da apólice.",
  perdido: "Negócio encerrado. Exige motivo de perda.",
};
export const stageExplanation = (stage) => STAGE_EXPLANATIONS[normalizeStage(stage)] || "";
export const phaseOf = (stage) => STAGE_PHASES.find((p) => p.stages.includes(normalizeStage(stage)));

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

// Rótulos legíveis dos status da cotação (Quote) — exibidos no CRM como
// espelho do status da aba COTAÇÕES, dentro do processo do CRM.
export const QUOTE_STATUS_LABELS = {
  cadastrando: "Cadastrando",
  aguardando_atribuicao: "Aguardando atribuição",
  atribuida_operador: "Atribuída ao operador",
  em_cotacao: "Em cotação",
  em_negociacao_seguradora: "Em negociação c/ seguradora",
  pendencia_informacoes: "Pendência de informações",
  pronta_enviar_vendedor: "Pronta para enviar",
  enviada_vendedor: "Enviada ao vendedor",
  proposta_apresentada: "Proposta apresentada",
  em_negociacao: "Em negociação",
  revisao_solicitada: "Revisão solicitada",
  negociacao_fechada: "Negociação fechada",
  dados_fechamento_pendente: "Dados de fechamento pendentes",
  aguardando_transmissao: "Aguardando transmissão",
  atribuida_transmissao: "Transmissão atribuída",
  em_transmissao: "Em transmissão",
  pendencia_transmissao: "Pendência de transmissão",
  transmitida: "Transmitida",
  apolice_emitida: "Apólice emitida",
  negocio_efetivado: "Negócio efetivado",
  negocio_perdido: "Negócio perdido",
  cancelada: "Cancelada",
};

export const quoteStatusLabel = (status) => QUOTE_STATUS_LABELS[status] || status || "—";

const QUOTE_STATUS_COLOR_MAP = {
  cadastrando: "hsl(215 20% 55%)",
  aguardando_atribuicao: "hsl(38 92% 50%)",
  atribuida_operador: "hsl(263 70% 56%)",
  em_cotacao: "hsl(217 96% 52%)",
  em_negociacao_seguradora: "hsl(263 70% 56%)",
  pendencia_informacoes: "hsl(25 95% 55%)",
  pronta_enviar_vendedor: "hsl(152 71% 40%)",
  enviada_vendedor: "hsl(152 71% 40%)",
  proposta_apresentada: "hsl(152 71% 40%)",
  em_negociacao: "hsl(280 65% 60%)",
  revisao_solicitada: "hsl(280 65% 60%)",
  negociacao_fechada: "hsl(280 65% 60%)",
  dados_fechamento_pendente: "hsl(280 65% 60%)",
  aguardando_transmissao: "hsl(116 47% 45%)",
  atribuida_transmissao: "hsl(116 47% 45%)",
  em_transmissao: "hsl(116 47% 45%)",
  pendencia_transmissao: "hsl(25 95% 55%)",
  transmitida: "hsl(116 47% 45%)",
  apolice_emitida: "hsl(116 47% 45%)",
  negocio_efetivado: "hsl(152 71% 38%)",
  negocio_perdido: "hsl(0 72% 51%)",
  cancelada: "hsl(0 72% 51%)",
};

export const quoteStatusColor = (status) => QUOTE_STATUS_COLOR_MAP[status] || "hsl(215 20% 55%)";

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