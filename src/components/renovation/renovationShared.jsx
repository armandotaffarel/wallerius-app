// Classes utilitárias reutilizáveis pelos componentes de Renovações.
export const buttonResetClass = (extra = "") =>
  `inline-flex items-center gap-1 bg-transparent border-0 p-0 ${extra}`;

export const avatarInitials = (name) => {
  if (!name) return "—";
  const p = name.trim().split(/\s+/);
  return p.length === 1
    ? p[0].slice(0, 2).toUpperCase()
    : (p[0][0] + p[p.length - 1][0]).toUpperCase();
};

// Mapeamento etapa -> rótulo curto (UI do módulo Renovações Empresariais).
export const ETAPA_SHORT = {
  planejamento: "Planejamento",
  levantamento_inicial: "Levantamento",
  atualizacao_qar: "QAR",
  coleta_documental: "Documentos",
  reserva_mercado: "Reserva de mercado",
  cotacao_andamento: "Cotação",
  pendencias_subscricao: "Sub. pendências",
  propostas_recebidas: "Propostas",
  comparativo_tecnico: "Comparativo",
  apresentacao: "Apresentação",
  negociacao: "Negociação",
  renovado: "Renovado",
  nao_renovado: "Não renovado",
  cancelado: "Cancelado",
};

// Mapeamento etapa -> tonalidade do badge (cores design tokens).
export const ETAPA_TONE = {
  planejamento: "bg-primary/10 text-primary border-primary/30",
  levantamento_inicial: "bg-primary/10 text-primary border-primary/30",
  atualizacao_qar: "bg-primary/10 text-primary border-primary/30",
  coleta_documental: "bg-primary/10 text-primary border-primary/30",
  reserva_mercado: "bg-chart-2/15 text-chart-2 border-chart-2/30",
  cotacao_andamento: "bg-primary/10 text-primary border-primary/30",
  pendencias_subscricao: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  propostas_recebidas: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  comparativo_tecnico: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  apresentacao: "bg-chart-4/10 text-chart-4 border-chart-4/30",
  negociacao: "bg-chart-4/10 text-chart-4 border-chart-4/30",
  renovado: "bg-chart-2/15 text-chart-2 border-chart-2/40",
  nao_renovado: "bg-destructive/10 text-destructive border-destructive/30",
  cancelado: "bg-muted text-muted-foreground border-border",
};

export const etapaTone = (k) => ETAPA_TONE[k] || "bg-muted text-muted-foreground border-border";

// Cor por prioridade.
export const PRIORITY_TXT = { urgente: "Crítico", alta: "Alta", media: "Média", baixa: "Baixa" };
export const PRIORITY_TONE = {
  urgente: "text-destructive",
  alta: "text-chart-3",
  media: "text-primary",
  baixa: "text-muted-foreground",
};