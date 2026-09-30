// Constantes e helpers do módulo Renovações Empresariais.

export const ETAPAS = [
  { key: "planejamento", label: "Planejamento" },
  { key: "levantamento_inicial", label: "Levantamento inicial" },
  { key: "atualizacao_qar", label: "Atualização de QAR" },
  { key: "coleta_documental", label: "Coleta documental" },
  { key: "reserva_mercado", label: "Reserva de mercado" },
  { key: "cotacao_andamento", label: "Cotação em andamento" },
  { key: "pendencias_subscricao", label: "Pendências de subscrição" },
  { key: "propostas_recebidas", label: "Propostas recebidas" },
  { key: "comparativo_tecnico", label: "Comparativo técnico" },
  { key: "apresentacao", label: "Apresentação" },
  { key: "negociacao", label: "Negociação" },
  { key: "renovado", label: "Renovado" },
  { key: "nao_renovado", label: "Não renovado" },
  { key: "cancelado", label: "Cancelado" },
];
export const ETAPA_LABEL = Object.fromEntries(ETAPAS.map((e) => [e.key, e.label]));
export const ETAPA_KEYS = ETAPAS.map((e) => e.key);
export const ETAPAS_FINAIS = ["renovado", "nao_renovado", "cancelado"];

export const BLOQUEIOS = [
  { key: "sem_bloqueio", label: "Sem bloqueio" },
  { key: "aguardando_cliente", label: "Aguardando cliente" },
  { key: "aguardando_seguradora", label: "Aguardando seguradora" },
  { key: "aguardando_qar", label: "Aguardando QAR" },
  { key: "aguardando_documento", label: "Aguardando documento" },
  { key: "aguardando_decisao_comercial", label: "Aguardando decisão comercial" },
  { key: "aguardando_emissao", label: "Aguardando emissão" },
  { key: "outro", label: "Outro" },
];
export const BLOQUEIO_LABEL = Object.fromEntries(BLOQUEIOS.map((b) => [b.key, b.label]));

export const PRIORIDADES = [
  { key: "baixa", label: "Baixa" },
  { key: "media", label: "Média" },
  { key: "alta", label: "Alta" },
  { key: "urgente", label: "Urgente" },
];
export const PRIORIDADE_LABEL = Object.fromEntries(PRIORIDADES.map((p) => [p.key, p.label]));

export const STATUS_GERAL = [
  { key: "ativo", label: "Ativo" },
  { key: "renovado", label: "Renovado" },
  { key: "nao_renovado", label: "Não renovado" },
  { key: "cancelado", label: "Cancelado" },
  { key: "pausado", label: "Pausado" },
];

export const MERCADO_STATUS = [
  { key: "nao_iniciada", label: "Não iniciada" },
  { key: "reserva_solicitada", label: "Reserva solicitada" },
  { key: "mercado_reservado", label: "Mercado reservado" },
  { key: "mercado_bloqueado", label: "Mercado bloqueado" },
  { key: "cotacao_enviada", label: "Cotação enviada" },
  { key: "aguardando_analise", label: "Aguardando análise" },
  { key: "info_adicional_solicitada", label: "Informação adicional solicitada" },
  { key: "pendencia_respondida", label: "Pendência respondida" },
  { key: "em_subscricao", label: "Em subscrição" },
  { key: "aceite_tecnico", label: "Aceite técnico" },
  { key: "proposta_recebida", label: "Proposta recebida" },
  { key: "negativa", label: "Negativa" },
  { key: "desistencia", label: "Desistência" },
];
export const MERCADO_STATUS_LABEL = Object.fromEntries(MERCADO_STATUS.map((m) => [m.key, m.label]));

export const QAR_TYPES = [
  { key: "qar", label: "QAR" },
  { key: "apolice_vigente", label: "Apólice vigente" },
  { key: "locais_valores", label: "Relação de locais e valores" },
  { key: "historico_sinistros", label: "Histórico de sinistros" },
  { key: "questionario_risco", label: "Questionário de risco" },
  { key: "fotografias", label: "Fotografias" },
  { key: "ppci_avcb", label: "PPCI/AVCB" },
  { key: "info_financeiras", label: "Informações financeiras" },
  { key: "docs_adicionais", label: "Documentos adicionais" },
];
export const QAR_TYPE_LABEL = Object.fromEntries(QAR_TYPES.map((q) => [q.key, q.label]));

export const QAR_STATUS = [
  { key: "pendente", label: "Pendente" },
  { key: "em_andamento", label: "Em andamento" },
  { key: "concluido", label: "Concluído" },
  { key: "desatualizado", label: "Desatualizado" },
  { key: "na", label: "Não se aplica" },
];
export const QAR_STATUS_LABEL = Object.fromEntries(QAR_STATUS.map((q) => [q.key, q.label]));

// Faixas de vencimento (ordem solicitada: 0-30, 31-60, 61-90, 91-120, >120, Vencidos)
export const FAIXAS = [
  { key: "0-30", label: "0 a 30 dias", test: (d) => d >= 0 && d <= 30 },
  { key: "31-60", label: "31 a 60 dias", test: (d) => d > 30 && d <= 60 },
  { key: "61-90", label: "61 a 90 dias", test: (d) => d > 60 && d <= 90 },
  { key: "91-120", label: "91 a 120 dias", test: (d) => d > 90 && d <= 120 },
  { key: "120+", label: "Acima de 120 dias", test: (d) => d > 120 },
  { key: "vencidos", label: "Vencidos", test: (d) => d < 0 },
];

// Dias restantes até o vencimento (usa hora local, sem timezone shift).
export function daysRemaining(dueDate, ref = new Date()) {
  if (!dueDate) return null;
  const d = new Date(dueDate.length === 10 ? `${dueDate}T00:00:00` : dueDate);
  if (isNaN(d.getTime())) return null;
  const today = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  return Math.ceil((d.getTime() - today.getTime()) / 86400000);
}

// Hoje no horário de Brasília (America/Sao_Paulo, UTC-3, sem horário de verão).
// Referência de "dia" para demandas diárias e prazos — evita deslocamento do dia
// quando o servidor/browser está em outro fuso. Retorna "YYYY-MM-DD".
export const brasiliaToday = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

export function faixaOf(days) {
  if (days === null || days === undefined) return null;
  return FAIXAS.find((f) => f.test(days)) || null;
}

export const fmtDate = (s) => {
  if (!s) return "—";
  try {
    // Data-only (YYYY-MM-DD): formata direto, sem shift de timezone, para
    // prazos/vencimentos não aparecerem com um dia a menos.
    if (s.length === 10) {
      const [y, m, d] = s.split("-");
      if (y && m && d) return `${d}/${m}/${y}`;
    }
    const d = new Date(s);
    if (isNaN(d.getTime())) return s;
    return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  } catch {
    return s;
  }
};

export const fmtDateTime = (s) => {
  if (!s) return "—";
  try {
    const d = new Date(s.length === 10 ? `${s}T00:00:00` : s);
    if (isNaN(d.getTime())) return s;
    return d.toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return s;
  }
};

export const fmtBRL = (n) =>
  n == null || isNaN(n)
    ? "—"
    : Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });