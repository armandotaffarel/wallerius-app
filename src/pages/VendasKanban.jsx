import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import QuoteKanbanBoard from "@/components/vendas/QuoteKanbanBoard";
import NewQuoteKanbanDialog from "@/components/vendas/NewQuoteKanbanDialog";
import { KanbanSquare, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

export default function VendasKanban() {
  const navigate = useNavigate();
  const { user, userRole } = useOutletContext();
  const [creating, setCreating] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const isOperator = userRole === "backoffice" || userRole === "master";

  const handleCreate = async ({ type, client_name, salesperson_email, salesperson_name, self_operator }) => {
    setCreating(true);
    try {
      const res = await base44.functions.invoke("quoteProcessAction", {
        action: "create",
        type,
        ...(client_name ? { client_name } : {}),
        ...(salesperson_email ? { salesperson_email, salesperson_name } : {}),
        ...(self_operator ? { self_operator: true } : {}),
      });
      if (res.data?.quote) navigate(`/quote-process?id=${res.data.quote.id}`);
    } finally {
      setCreating(false);
      setFormOpen(false);
    }
  };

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
        <Button onClick={() => setFormOpen(true)} disabled={creating} variant="default" size="sm" className="gap-1.5">
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Nova Cotação
        </Button>
      </div>
      <QuoteKanbanBoard onOpenQuote={(q) => navigate(`/quote-process?id=${q.id}`)} />
      <NewQuoteKanbanDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onCreated={handleCreate}
        isOperator={isOperator}
      />
    </div>
  );
}