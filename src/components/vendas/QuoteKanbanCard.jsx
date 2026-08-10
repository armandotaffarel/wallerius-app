import { Draggable } from "@hello-pangea/dnd";
import { cn } from "@/lib/utils";
import InsurerBadge from "@/components/shared/InsurerBadge";

const PRIORITY_STYLES = {
  urgente: "bg-destructive/15 text-destructive border-destructive/30",
  alta: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  media: "bg-primary/10 text-primary border-primary/20",
  baixa: "bg-muted text-muted-foreground border-border",
};
const PRIORITY_LABEL = { urgente: "Urgente", alta: "Alta", media: "Média", baixa: "Baixa" };

export default function QuoteKanbanCard({ quote, index, onOpen }) {
  const handleClick = (e) => {
    // Evita navegar quando o gesto foi um arraste (dnd dispara click só em clique real)
    if (onOpen) onOpen(quote);
  };
  return (
    <Draggable draggableId={quote.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={handleClick}
          className={cn(
            "bg-card border border-border rounded-lg p-3 shadow-sm hover:shadow-md hover:border-primary/40 transition-all cursor-grab active:cursor-grabbing",
            snapshot.isDragging && "shadow-lg ring-2 ring-primary/40 rotate-1"
          )}
        >
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-mono font-semibold text-primary">{quote.process_number || "—"}</span>
            <span className={cn("text-[10px] font-medium px-1.5 py-0.5 rounded-full border whitespace-nowrap", PRIORITY_STYLES[quote.priority] || PRIORITY_STYLES.media)}>
              {PRIORITY_LABEL[quote.priority] || "Média"}
            </span>
          </div>
          <p className="text-sm font-medium text-foreground truncate mb-1">{quote.client_name || "Cliente não informado"}</p>
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span className="truncate">{quote.type || "—"}</span>
            {quote.insurer && <InsurerBadge name={quote.insurer} />}
          </div>
          {(() => {
            // Exibe o valor total real quando existir (total_premium > net_premium > premium_estimate),
            // para o rodapé da coluna somar sempre o mesmo valor exibido no card.
            const total = Number(quote.total_premium) || Number(quote.net_premium) || Number(quote.premium_estimate) || 0;
            const etiqueta = Number(quote.total_premium) ? "Total"
              : Number(quote.net_premium) ? "Líquido"
              : Number(quote.premium_estimate) ? "Estimado"
              : null;
            if (!total) return null;
            return (
              <p className="text-xs font-semibold text-foreground mt-1.5">
                {etiqueta && <span className="text-[10px] text-muted-foreground font-medium mr-1">{etiqueta}:</span>}
                R$ {total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            );
          })()}
        </div>
      )}
    </Draggable>
  );
}