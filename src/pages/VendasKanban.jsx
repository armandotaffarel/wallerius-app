import QuoteKanbanBoard from "@/components/vendas/QuoteKanbanBoard";
import { KanbanSquare } from "lucide-react";

export default function VendasKanban() {
  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <KanbanSquare className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-xl font-heading font-semibold text-foreground">Vendas — Pipeline Kanban</h1>
            <p className="text-xs text-muted-foreground">Arraste as cotações entre as etapas de negociação</p>
          </div>
        </div>
      </div>
      <QuoteKanbanBoard />
    </div>
  );
}