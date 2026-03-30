import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";
import StatusBadge from "../components/shared/StatusBadge";
import QuoteFormDialog from "../components/quotes/QuoteFormDialog";

const typeLabels = {
  rural: "Rural", auto: "Auto", patrimonial: "Patrimonial",
  life: "Vida", fleet: "Frota", equipment: "Equipamentos",
  liability: "RC Geral", corporate: "Corporativo", other: "Outros",
};

export default function Quotes() {
  const { user } = useOutletContext();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Quote.list("-created_date", 100);
    setQuotes(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (form) => {
    if (editing) {
      await base44.entities.Quote.update(editing.id, form);
    } else {
      await base44.entities.Quote.create({ ...form, salesperson_email: user?.email });
    }
    load();
    setEditing(null);
  };

  const filtered = quotes.filter((q) =>
    !search || q.client_name?.toLowerCase().includes(search.toLowerCase()) ||
    q.type?.toLowerCase().includes(search.toLowerCase())
  );

  const formatCurrency = (v) => v ? `R$ ${Number(v).toLocaleString("pt-BR")}` : "-";

  return (
    <div className="space-y-6">
      <PageHeader title="Cotações" subtitle={`${filtered.length} cotações`}>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" />
          Nova Cotação
        </Button>
      </PageHeader>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar cotação..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Tipo</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Cliente</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden md:table-cell">Seguradora</th>
                  <th className="text-right text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Prêmio Est.</th>
                  <th className="text-center text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Status</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden lg:table-cell">Data</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => (
                  <tr key={q.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors cursor-pointer" onClick={() => { setEditing(q); setDialogOpen(true); }}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Calculator className="h-4 w-4 text-secondary/60" />
                        <span className="text-sm font-medium text-foreground">{typeLabels[q.type] || q.type}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground hidden md:table-cell">{q.insurer || "-"}</td>
                    <td className="px-4 py-3 text-sm text-foreground text-right font-medium">{formatCurrency(q.premium_estimate)}</td>
                    <td className="px-4 py-3 text-center"><StatusBadge status={q.status} /></td>
                    <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">{q.created_date ? new Date(q.created_date).toLocaleDateString("pt-BR") : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-sm text-muted-foreground">Nenhuma cotação encontrada</p>
            </div>
          )}
        </div>
      )}

      <QuoteFormDialog open={dialogOpen} onOpenChange={setDialogOpen} quote={editing} onSave={handleSave} />
    </div>
  );
}