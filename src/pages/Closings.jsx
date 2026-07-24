import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Search, DollarSign } from "lucide-react";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import ClosingsTable from "@/components/closings/ClosingsTable";
import ClosingRegistrationDialog from "@/components/quoteprocess/ClosingRegistrationDialog";

export default function Closings() {
  const { userRole } = useOutletContext();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editQuote, setEditQuote] = useState(null);
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("desc");

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(d => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500);
    setQuotes(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleEditSubmit = async (data) => {
    await base44.functions.invoke("quoteProcessAction", { action: "mark_effectuated", quote_id: editQuote.id, ...data });
    setEditQuote(null);
    await load();
  };

  const term = search.trim().toLowerCase();
  const filtered = quotes
    .filter((q) => !term || q.client_name?.toLowerCase().includes(term) || q.process_number?.includes(term))
    .sort((a, b) => {
      if (!sortKey) return 0;
      const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
      return sortDir === "asc" ? diff : -diff;
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Fechamentos</h1>
        <p className="text-sm text-muted-foreground mt-1">{userRole === "vendedor" ? "Acompanhe seus negócios efetivados" : "Acompanhe e edite os negócios efetivados"}</p>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar cliente ou nº processo..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <DollarSign className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhum fechamento registrado ainda</p>
        </div>
      ) : (
        <ClosingsTable quotes={filtered} onEdit={setEditQuote} userRole={userRole} sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
      )}

      {editQuote && (
        <ClosingRegistrationDialog
          quote={editQuote}
          open={!!editQuote}
          onOpenChange={(v) => !v && setEditQuote(null)}
          hideCommission={userRole === "vendedor"}
          onSubmit={handleEditSubmit}
        />
      )}
    </div>
  );
}