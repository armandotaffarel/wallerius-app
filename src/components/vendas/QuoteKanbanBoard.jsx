import { useEffect, useState, useCallback } from "react";
import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import QuoteKanbanCard from "./QuoteKanbanCard";

// Colunas espelham 1:1 os status do workflow de cotação (Quote), de forma que
// TODA cotação existente caia em uma coluna conforme seu status atual.
const COLUMNS = [
  { id: "cadastrando",                 title: "Cadastrando",                dot: "bg-zinc-400" },
  { id: "aguardando_atribuicao",       title: "Aguardando Atribuição",      dot: "bg-blue-400" },
  { id: "atribuida_operador",          title: "Atribuída ao Operador",      dot: "bg-blue-500" },
  { id: "em_cotacao",                  title: "Em Cotação",                 dot: "bg-primary" },
  { id: "em_negociacao_seguradora",    title: "Neg. Seguradora",            dot: "bg-chart-2" },
  { id: "pendencia_informacoes",       title: "Pendência Informações",      dot: "bg-amber-500" },
  { id: "pronta_enviar_vendedor",      title: "Pronta p/ Enviar",           dot: "bg-cyan-500" },
  { id: "enviada_vendedor",            title: "Enviada ao Vendedor",        dot: "bg-teal-500" },
  { id: "proposta_apresentada",         title: "Proposta Apresentada",       dot: "bg-chart-3" },
  { id: "em_negociacao",                title: "Em Negociação",               dot: "bg-chart-4" },
  { id: "revisao_solicitada",          title: "Revisão Solicitada",         dot: "bg-purple-500" },
  { id: "negociacao_fechada",           title: "Negociação Fechada",         dot: "bg-secondary" },
  { id: "dados_fechamento_pendente",    title: "Dados de Fechamento Pend.",  dot: "bg-orange-500" },
  { id: "aguardando_transmissao",       title: "Aguardando Transmissão",    dot: "bg-yellow-500" },
  { id: "atribuida_transmissao",        title: "Atribuída p/ Transmissão",   dot: "bg-yellow-600" },
  { id: "em_transmissao",               title: "Em Transmissão",             dot: "bg-amber-600" },
  { id: "pendencia_transmissao",        title: "Pendência de Transmissão",   dot: "bg-red-500" },
  { id: "transmitida",                  title: "Transmitida",                dot: "bg-emerald-500" },
  { id: "apolice_emitida",              title: "Apólice Emitida",            dot: "bg-green-600" },
  { id: "negocio_efetivado",            title: "Negócio Efetivado",          dot: "bg-green-700" },
  { id: "negocio_perdido",              title: "Negócio Perdido",            dot: "bg-destructive" },
  { id: "cancelada",                    title: "Cancelada",                  dot: "bg-zinc-600" },
];

const brl = (v) => "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 });

export default function QuoteKanbanBoard({ onOpenQuote }) {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [moving, setMoving] = useState(false);

  const load = useCallback(async () => {
    try {
      const all = await base44.entities.Quote.list("-updated_date", 500);
      const colIds = new Set(COLUMNS.map((c) => c.id));
      setQuotes(all.filter((q) => q.status && colIds.has(q.status)));
    } catch (e) {
      console.error("Erro ao carregar cotações", e);
      setQuotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    // Atualização em tempo real: qualquer movimentação feita no processo
    // (QuoteProcess, drag de outro usuário, edição externa etc.) reflete aqui.
    const unsubscribe = base44.entities.Quote.subscribe((event) => {
      const cols = new Set(COLUMNS.map((c) => c.id));
      if (event.type === "update") {
        const id = event.data?.id;
        if (!id) return;
        setQuotes((prev) => {
          const exists = prev.some((q) => q.id === id);
          const inBoard = event.data?.status && cols.has(event.data.status);
          if (!exists && !inBoard) return prev;
          if (exists && !inBoard) return prev.filter((q) => q.id !== id);
          const idx = prev.findIndex((q) => q.id === id);
          if (idx === -1) return [...prev, event.data];
          const next = [...prev];
          next[idx] = { ...next[idx], ...event.data };
          return next;
        });
      } else if (event.type === "create") {
        const d = event.data;
        if (d?.status && cols.has(d.status)) {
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

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) return;
    const newStatus = destination.droppableId;
    const quote = quotes.find((q) => q.id === draggableId);
    const prevStatus = quote?.status;

    // Atualização otimista — refletida imediatamente no quadro.
    setQuotes((prev) => prev.map((q) => (q.id === draggableId ? { ...q, status: newStatus } : q)));
    setMoving(true);
    try {
      await base44.entities.Quote.update(draggableId, { status: newStatus });
    } catch (e) {
      // Reverte em caso de erro (ex: permissão RLS negada).
      setQuotes((prev) => prev.map((q) => (q.id === draggableId ? { ...q, status: prevStatus } : q)));
      alert("Não foi possível mover esta cotação. Verifique suas permissões.");
    } finally {
      setMoving(false);
    }
  };

  const grouped = (status) => quotes.filter((q) => q.status === status);
  const total = (status) => grouped(status).reduce((s, q) => s + (Number(q.premium_estimate) || 0), 0);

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
              return (
                <div key={col.id} className="flex flex-col min-w-[240px] w-72 bg-muted/30 rounded-xl border border-border/60 shrink-0">
                  <div className="flex items-center justify-between px-3 py-2.5 border-b border-border/60">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={cn("w-2 h-2 rounded-full shrink-0", col.dot)} />
                      <p className="text-xs font-heading font-semibold text-foreground truncate">{col.title}</p>
                    </div>
                    <span className="text-[10px] font-medium text-muted-foreground bg-background/80 px-1.5 py-0.5 rounded-full">{items.length}</span>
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