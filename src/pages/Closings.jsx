import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { DollarSign, ShieldAlert } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ClosingsTable from "@/components/closings/ClosingsTable";
import ClosingsFilters from "@/components/closings/ClosingsFilters";
import ClosingsSummaryCards from "@/components/closings/ClosingsSummaryCards";
import ClosingRegistrationDialog from "@/components/quoteprocess/ClosingRegistrationDialog";
import { policyCommissionValue } from "@/lib/commissionCalc";

export default function Closings() {
  const { userRole } = useOutletContext();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [salespersonFilter, setSalespersonFilter] = useState("all");
  const [insurerFilter, setInsurerFilter] = useState("all");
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
    const [quoteData, policyData] = await Promise.all([
      base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500),
      base44.entities.Policy.list("-start_date", 1000),
    ]);
    // Apólices registradas pelo fluxo do sistema ou importadas via Excel também são negócios fechados
    const policiesAsClosings = policyData.map((p) => ({
      id: `policy-${p.id}`,
      _isPolicy: true,
      process_number: p.policy_number,
      client_name: p.client_name,
      closed_insurer: p.insurer,
      type: p.insurance_line,
      salesperson_name: p.salesperson_name || p.salesperson_email || "Não atribuído",
      net_premium: p.net_premium || p.premium || 0,
      total_premium: p.premium || p.net_premium || 0,
      commission_rate_worked: p.commission_rate || 0,
      worked_commission: policyCommissionValue(p),
      installments_count: null,
      closing_coverage_start: p.start_date,
    }));
    setQuotes([...quoteData, ...policiesAsClosings]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleEditSubmit = async (data) => {
    await base44.functions.invoke("quoteProcessAction", { action: "mark_effectuated", quote_id: editQuote.id, ...data });
    setEditQuote(null);
    await load();
  };

  const salespeople = useMemo(
    () => [...new Set(quotes.map((q) => q.salesperson_name).filter(Boolean))].sort(),
    [quotes]
  );
  const insurers = useMemo(
    () => [...new Set(quotes.map((q) => q.closed_insurer).filter(Boolean))].sort(),
    [quotes]
  );

  const term = search.trim().toLowerCase();
  const filtered = quotes
    .filter((q) => !term || q.client_name?.toLowerCase().includes(term) || q.process_number?.includes(term))
    .filter((q) => salespersonFilter === "all" || q.salesperson_name === salespersonFilter)
    .filter((q) => insurerFilter === "all" || q.closed_insurer === insurerFilter)
    .sort((a, b) => {
      if (!sortKey) return 0;
      const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
      return sortDir === "asc" ? diff : -diff;
    });

  if (userRole !== "master") {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-heading font-semibold text-foreground">Acesso restrito</h2>
        <p className="text-sm text-muted-foreground mt-1">A aba de Fechamentos é exclusiva para o gerente master.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Fechamentos</h1>
        <p className="text-sm text-muted-foreground mt-1">Acompanhe e edite os negócios efetivados</p>
      </div>

      <ClosingsFilters
        search={search}
        onSearch={setSearch}
        salespeople={salespeople}
        salespersonFilter={salespersonFilter}
        onSalespersonFilter={setSalespersonFilter}
        insurers={insurers}
        insurerFilter={insurerFilter}
        onInsurerFilter={setInsurerFilter}
      />

      {!loading && <ClosingsSummaryCards quotes={filtered} showCommission={userRole !== "vendedor"} />}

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