import { useNavigate } from "react-router-dom";
import QuoteKanbanBoard from "@/components/vendas/QuoteKanbanBoard";
import { KanbanSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function VendasKanban() {
  const navigate = useNavigate();
  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <KanbanSquare className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-xl font-heading font-semibold text-foreground">Vendas — Pipeline Kanban</h1>
            <p className="text-xs text-muted-foreground">Arraste as cotações entre as etapas de negociação • clique para abrir o processo</p>
          </div>
        </div>
        <Button onClick={() => navigate("/quotes")} variant="default" size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" /> Nova Cotação
        </Button>
      </div>
      <QuoteKanbanBoard onOpenQuote={(q) => navigate(`/quote-process?id=${q.id}`)} />
    </div>
  );
}