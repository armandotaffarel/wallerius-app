// Cotações solicitadas no mês e conversão em negócios efetivados.
// Sem comissão: usa apenas prêmio (líquido, ou estimado quando ainda não há proposta).

export const QUOTE_STAGE_LABELS = {
  cadastrando: "Cadastrando",
  aguardando_atribuicao: "Aguardando atribuição",
  atribuida_operador: "Atribuída ao operador",
  em_cotacao: "Em cotação",
  em_negociacao_seguradora: "Negociação c/ seguradora",
  pendencia_informacoes: "Pendência de informações",
  pronta_enviar_vendedor: "Pronta p/ enviar",
  enviada_vendedor: "Enviada ao vendedor",
  proposta_apresentada: "Proposta apresentada",
  em_negociacao: "Em negociação",
  revisao_solicitada: "Revisão solicitada",
  negociacao_fechada: "Negociação fechada",
  dados_fechamento_pendente: "Fechamento pendente",
  aguardando_transmissao: "Aguardando transmissão",
  atribuida_transmissao: "Em transmissão",
  em_transmissao: "Em transmissão",
  pendencia_transmissao: "Pendência de transmissão",
  transmitida: "Transmitida",
  apolice_emitida: "Apólice emitida",
  negocio_efetivado: "Efetivado",
  negocio_perdido: "Perdido",
  cancelada: "Cancelada",
};

const WON = new Set(["negocio_efetivado"]);

export const quoteMonthKey = (q) => (q?.created_date ? String(q.created_date).slice(0, 7) : null);

const num = (v) => Number(v || 0);

export function buildQuoteConversion(quotes = [], monthKey) {
  const rows = quotes
    .filter((q) => quoteMonthKey(q) === monthKey)
    .map((q) => {
      const won = WON.has(q.status);
      const value = num(q.net_premium) || num(q.closing?.net_premium) || num(q.premium_estimate) || num(q.total_premium);
      return {
        id: q.id,
        process_number: q.process_number,
        name: q.client_name || "Sem nome",
        stage: QUOTE_STAGE_LABELS[q.status] || q.status,
        won,
        lost: q.status === "negocio_perdido" || q.status === "cancelada",
        realized: won ? value : 0,
        pending: won ? 0 : value,
      };
    })
    .sort((a, b) => Number(b.won) - Number(a.won) || b.realized - a.realized || b.pending - a.pending);

  const total = rows.length;
  const wonCount = rows.filter((r) => r.won).length;
  return {
    rows,
    total,
    wonCount,
    pct: total ? Math.round((wonCount / total) * 1000) / 10 : 0,
    realized: rows.reduce((s, r) => s + r.realized, 0),
    pending: rows.reduce((s, r) => s + r.pending, 0),
  };
}