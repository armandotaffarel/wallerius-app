import { useEffect, useState, useCallback } from "react";
import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import QuoteKanbanCard from "./QuoteKanbanCard";

const COLUMNS = [
  { id: "em_cotacao",               title: "Em Cotação",          dot: "bg-primary" },
  { id: "em_negociacao_seguradora",  title: "Neg. Seguradora",     dot: "bg-chart-2" },
  { id: "proposta_apresentada",     title: "Proposta Apresentada",dot: "bg-chart-3" },
  { id: "em_negociacao",            title: "Em Negociação",        dot: "bg-chart-4" },
  { id: "negociacao_fechada",       title: "Negociação Fechada",  dot: "bg-secondary" },
  { id: "negocio_perdido",          title: "Negócio Perdido",      dot: "bg-destructive" },
];

const brl = (v) => "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 });

export default function QuoteKanbanBoard({ onOpenQuote }) {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [moving, setMoving] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await base44.entities.Quote.list("-updated_date", 500);
      const colIds = new Set(COLUMNS.map((c) => c.id));
      setQuotes(all.filter((q) => colIds.has(q.status)));
    } catch (e) {
      console.error("Erro ao carregar cotações", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) return;
    const newStatus = destination.droppableId;
    // Atualização otimista — reordenando localmente
    setQuotes((prev) => prev.map((q) => (q.id === draggableId ? { ...q, status: newStatus } : q)));
    setMoving(draggableId);
    try {
      await base44.entities.Quote.update(draggableId, { status: newStatus });
    } catch (e) {
      // Reverte em caso de erro (ex: permissão RLS negada)
      setQuotes((prev) => prev.map((q) => (q.id === draggableId ? { ...q, status: source.droppableId } : q)));
      alert("Não foi possível mover esta cotação. Verifique suas permissões.");
    } finally {
      setMoving(null);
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