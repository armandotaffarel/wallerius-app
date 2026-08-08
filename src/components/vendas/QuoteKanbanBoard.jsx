import { useEffect, useState, useCallback } from "react";
import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { base44 } from "@/api/base44Client";
import { Loader2, AlarmClock } from "lucide-react";
import { cn } from "@/lib/utils";
import QuoteKanbanCard from "./QuoteKanbanCard";

// Cada coluna do Kanban agrupa um ou mais status reais do Quote. O status
// exibido/setado ao arrastar é o `primary` da coluna; status vizinhos ficam
// agrupados visualmente sem修改r seu valor real no banco (exceto quando
// arrastados — aí passam a valer o primary do destino).
const COLUMNS = [
  { id: "cadastrando",              title: "CADASTRANDO",                    dot: "bg-zinc-400",     primary: "cadastrando",              statuses: ["cadastrando"] },
  { id: "aguardando_atribuicao",    title: "AGUARDANDO ATRIBUIÇÃO",           dot: "bg-blue-400",     primary: "aguardando_atribuicao",    statuses: ["aguardando_atribuicao"] },
  { id: "atribuida_operador",       title: "ATRIBUÍDA AO OPERADOR",          dot: "bg-blue-500",     primary: "atribuida_operador",       statuses: ["atribuida_operador"] },
  { id: "em_cotacao",               title: "EM COTAÇÃO",                     dot: "bg-primary",      primary: "em_cotacao",               statuses: ["em_cotacao", "pendencia_informacoes", "pronta_enviar_vendedor"] },
  { id: "em_negociacao_seguradora", title: "NEGOCIAÇÃO COM A SEGURADORA",    dot: "bg-chart-2",      primary: "em_negociacao_seguradora", statuses: ["em_negociacao_seguradora"] },
  { id: "enviada_vendedor",         title: "ENVIADA AO VENDEDOR",            dot: "bg-teal-500",     primary: "enviada_vendedor",         statuses: ["enviada_vendedor"] },
  { id: "proposta_apresentada",     title: "PROPOSTA APRESENTADA",           dot: "bg-chart-3",      primary: "proposta_apresentada",     statuses: ["proposta_apresentada", "em_negociacao", "revisao_solicitada"] },
  { id: "negociacao_fechada",       title: "NEGOCIAÇÃO FECHADA",             dot: "bg-secondary",    primary: "negociacao_fechada",       statuses: ["negociacao_fechada", "dados_fechamento_pendente", "aguardando_transmissao", "atribuida_transmissao", "em_transmissao", "pendencia_transmissao", "transmitida", "apolice_emitida"] },
  { id: "negocio_efetivado",        title: "NEGOCIO EFETIVADO",              dot: "bg-green-700",    primary: "negocio_efetivado",        statuses: ["negocio_efetivado"] },
  { id: "negocio_perdido",          title: "NEGOCIO PERDIDO",                dot: "bg-destructive",  primary: "negocio_perdido",          statuses: ["negocio_perdido"] },
  { id: "cancelada",                title: "CANCELADA",                     dot: "bg-zinc-600",     primary: "cancelada",                statuses: ["cancelada"] },
];

const STATUS_TO_COL = {};
COLUMNS.forEach((c) => c.statuses.forEach((s) => { STATUS_TO_COL[s] = c.id; }));

const brl = (v) => "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 });

export default function QuoteKanbanBoard({ onOpenQuote }) {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [moving, setMoving] = useState(false);

  const load = useCallback(async () => {
    try {
      const all = await base44.entities.Quote.list("-updated_date", 500);
      setQuotes(all.filter((q) => q.status && STATUS_TO_COL[q.status]));
    } catch (e) {
      console.error("Erro ao carregar cotações", e);
      setQuotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    // Atualização em tempo real: qualquer movimentação no QuoteProcess (ou
    // arraste de outro usuário) refletida imediatamente no quadro.
    const unsubscribe = base44.entities.Quote.subscribe((event) => {
      if (event.type === "update") {
        const id = event.data?.id;
        if (!id) return;
        setQuotes((prev) => {
          const exists = prev.some((q) => q.id === id);
          const inBoard = event.data?.status && STATUS_TO_COL[event.data.status];
          if (exists && !inBoard) return prev.filter((q) => q.id !== id);
          if (!exists && !inBoard) return prev;
          const idx = prev.findIndex((q) => q.id === id);
          if (idx === -1) return [...prev, event.data];
          const next = [...prev];
          next[idx] = { ...next[idx], ...event.data };
          return next;
        });
      } else if (event.type === "create") {
        const d = event.data;
        if (d?.status && STATUS_TO_COL[d.status]) {
          setQuotes((prev) => (prev.some((q) => q.id === d.id) ? prev : [...prev, d]));
        }
      } else if (event.type === "delete") {
        const id = event.data?.id;
        if (!id) return;
        setQuotes((prev) => prev.filter((q) => q.id !== id));
      }
    });
    return () => unsubscribe?.();
  }, [load]);

  // Recarga automática a cada 1 minuto: além da subscrição realtime, refaz a
  // carga completa periodicamente para captar mudanças que eventualmente
  // cheguem fora do canal de eventos (outras abas, concorrência, etc.).
  useEffect(() => {
    const interval = setInterval(() => { load(); }, 60 * 1000);
    return () => clearInterval(interval);
  }, [load]);

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) return;
    const col = COLUMNS.find((c) => c.id === destination.droppableId);
    if (!col) return;
    const newStatus = col.primary;
    const quote = quotes.find((q) => q.id === draggableId);
    const prevStatus = quote?.status;

    setQuotes((prev) => prev.map((q) => (q.id === draggableId ? { ...q, status: newStatus } : q)));
    setMoving(true);
    try {
      await base44.entities.Quote.update(draggableId, { status: newStatus });
    } catch (e) {
      setQuotes((prev) => prev.map((q) => (q.id === draggableId ? { ...q, status: prevStatus } : q)));
      alert("Não foi possível mover esta cotação. Verifique suas permissões.");
    } finally {
      setMoving(false);
    }
  };

  const inCol = (colId, status) => COLUMNS.find((c) => c.id === colId)?.statuses.includes(status);
  const grouped = (colId) => quotes.filter((q) => inCol(colId, q.status));
  const total = (colId) => grouped(colId).reduce((s, q) => s + (Number(q.premium_estimate) || 0), 0);

  return (
    <div className="h-[calc(100vh-180px)]">
      {loading ? (
        <div className="flex items-center justify-center h-full text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" /> Carregando cotações…
        </div>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="flex gap-3 h-full overflow-x-auto kanban-scrollbar pb-2">
            {COLUMNS.map((col) => {
              const items = grouped(col.id);
              // "AGUARDANDO ATRIBUIÇÃO" é a única coluna de ação imediata dos operadores:
              // quando há itens na fila, ganha destaque visual (borda primary + cabeçalho
              // pulsante + selo no contador) para que não fique escondida entre as demais.
              const isFilaAtribuicao = col.id === "aguardando_atribuicao";
              const hasItems = items.length > 0;
              // Destaque permanente (mesmo vazia) + intensificação quando há itens:
              // borda primary sempre presente, mais espessa e com ring quando populada.
              const filaBase = isFilaAtribuicao;
              const filaAtiva = isFilaAtribuicao && hasItems;
              return (
                <div
                  key={col.id}
                  className={cn(
                    "flex flex-col min-w-[230px] w-72 rounded-xl border-2 shrink-0 transition-colors",
                    filaAtiva
                      ? "bg-primary/5 border-primary ring-2 ring-primary/20 shadow-md shadow-primary/10"
                      : filaBase
                        ? "bg-primary/[0.03] border-primary/40"
                        : "bg-muted/30 border-border/60"
                  )}
                >
                  <div className={cn("flex items-center justify-between px-3 py-2.5 border-b-2", filaBase ? (filaAtiva ? "border-primary/50 bg-primary/10" : "border-primary/30 bg-primary/[0.05]") : "border-border/60")}>
                    <div className="flex items-center gap-2 min-w-0">
                      {filaBase ? (
                        <span className="relative flex h-2.5 w-2.5 shrink-0">
                          {filaAtiva && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-60" />}
                          <span className={cn("relative inline-flex rounded-full h-2.5 w-2.5", filaAtiva ? "bg-primary" : "bg-primary/50")} />
                        </span>
                      ) : (
                        <span className={cn("w-2 h-2 rounded-full shrink-0", col.dot)} />
                      )}
                      <p className={cn("text-xs font-heading truncate", filaBase ? "font-bold text-primary uppercase tracking-wide" : "font-semibold text-foreground")}>{col.title}</p>
                      {filaBase && <AlarmClock className={cn("h-3.5 w-3.5 shrink-0", filaAtiva ? "text-primary" : "text-primary/50")} />}
                    </div>
                    <span className={cn("text-[10px] font-medium px-1.5 py-0.5 rounded-full",
                      filaAtiva ? "bg-primary text-primary-foreground font-bold" : filaBase ? "text-primary bg-primary/10 font-semibold" : "text-muted-foreground bg-background/80")}>
                      {items.length}
                    </span>
                  </div>
                  <Droppable droppableId={col.id} type="QUOTE">
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={cn(
                          "flex-1 overflow-y-auto kanban-scrollbar p-2 space-y-2 transition-colors min-h-[80px]",
                          snapshot.isDraggingOver && "bg-primary/5"
                        )}
                      >
                        {items.length === 0 && !snapshot.isDraggingOver && (
                          <p className="text-[11px] text-muted-foreground/50 text-center py-6">Solte aqui</p>
                        )}
                        {items.map((q, i) => (
                          <QuoteKanbanCard key={q.id} quote={q} index={i} onOpen={onOpenQuote} />
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                  {items.length > 0 && (
                    <div className="px-3 py-2 border-t border-border/60 text-[11px] text-muted-foreground">
                      Total: <span className="font-semibold text-foreground">{brl(total(col.id))}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </DragDropContext>
      )}
      {moving && (
        <div className="fixed bottom-4 right-4 bg-primary text-primary-foreground text-xs px-3 py-2 rounded-lg shadow-lg flex items-center gap-2 z-50">
          <Loader2 className="h-3 w-3 animate-spin" /> Movendo cotação…
        </div>
      )}
    </div>
  );
}