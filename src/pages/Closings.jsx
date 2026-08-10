import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { DollarSign, ShieldAlert } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ClosingsTable from "@/components/closings/ClosingsTable";
import ClosingsFilters from "@/components/closings/ClosingsFilters";
import ClosingRegistrationDialog from "@/components/quoteprocess/ClosingRegistrationDialog";
import PeriodFilter from "@/components/shared/PeriodFilter";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";

export default function Closings() {
  const { userRole } = useOutletContext();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [salespersonFilter, setSalespersonFilter] = useState("all");
  const [insurerFilter, setInsurerFilter] = useState("all");
  const [prepostoFilter, setPrepostoFilter] = useState("all");
  const [editQuote, setEditQuote] = useState(null);
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("desc");
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });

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
    const [quoteData, policyData, usersRes] = await Promise.all([
      base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500),
      base44.entities.Policy.list("-start_date", 1000),
      base44.functions.invoke("listAllUsersBasic", {}),
    ]);
    // Mapa e-mail -> nome de exibição atual (apelido > nome cadastrado > nome da conta), para não depender
    // do texto de vendedor gravado no momento do fechamento (que pode estar desatualizado ou divergente).
    const userMap = {};
    (usersRes?.data?.users || []).forEach((u) => {
      userMap[u.email] = u.nickname || u.display_name || u.full_name;
    });
    const resolveName = (email, fallbackName) => (email && userMap[email]) || fallbackName || email || "Não atribuído";

    // Apólices registradas pelo fluxo do sistema ou importadas via Excel também são negócios fechados.
    // Políticas importadas via Excel (prefixos FCH- e LEG-) usam o início de vigência (start_date) como
    // data base de "fechamento"; apólices emitidas pelo sistema continuam usando created_date, já que o
    // registro foi criado no momento certo e o start_date é a vigência (pode diferir da data real do fechamento).
    const policiesAsClosings = policyData.map((p) => {
      const isImportedExcel = /^FCH-|^LEG-/i.test(p.policy_number || "");
      return {
        id: `policy-${p.id}`,
        _isPolicy: true,
        _isImportedExcel: isImportedExcel,
        process_number: p.policy_number,
        client_name: p.client_name,
        closed_insurer: p.insurer,
        type: p.insurance_line,
        salesperson_name: resolveName(p.salesperson_email, p.salesperson_name),
        net_premium: p.net_premium || p.premium || 0,
        total_premium: p.premium || p.net_premium || 0,
        installments_count: null,
        closing_coverage_start: p.start_date,
        effectuated_at: p.created_date,
        // Data base usada para filtrar/ordenar por período: início de vigência para importados via Excel
        // e data do registro para apólices emitidas pelo sistema e processos efetivados manualmente.
        base_closing_date: isImportedExcel ? (p.start_date || p.created_date) : p.created_date,
      };
    });
    // effectuated_at só existe em processos fechados após a introdução do campo; para registros
    // antigos, usamos updated_date como melhor aproximação da data real do fechamento.
    const quotesResolved = quoteData.map((q) => ({
      ...q,
      salesperson_name: resolveName(q.salesperson_email, q.salesperson_name),
      // Fallback em 2 níveis: efetivação → início de vigência → última atualização.
      // Sem o fallback de vigência, registros antigos sem `effectuated_at` caem só em
      // `updated_date`, que pode ter sido regravada depois (e.g. uma edição reabre em
      // outro mês), jogando o fechamento no mês errado do filtro de período.
      effectuated_at: q.effectuated_at || q.closing_coverage_start || q.updated_date,
      base_closing_date: q.effectuated_at || q.closing_coverage_start || q.updated_date,
    }));
    setQuotes([...quotesResolved, ...policiesAsClosings]);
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
  const prepostos = useMemo(
    () => [...new Set(quotes.flatMap((q) => [q.preposto1_vendedor_name, q.preposto2_vendedor_name]).filter(Boolean))].sort(),
    [quotes]
  );

  const periodRange = getPeriodRange(periodKey, customRange);
  const term = search.trim().toLowerCase();
  const filtered = quotes
    .filter((q) => !term || q.client_name?.toLowerCase().includes(term) || q.process_number?.includes(term))
    .filter((q) => salespersonFilter === "all" || q.salesperson_name === salespersonFilter)
    .filter((q) => insurerFilter === "all" || q.closed_insurer === insurerFilter)
    .filter((q) => prepostoFilter === "all" || q.preposto1_vendedor_name === prepostoFilter || q.preposto2_vendedor_name === prepostoFilter)
    .filter((q) => isDateInRange(q.base_closing_date || q.effectuated_at, periodRange))
    .sort((a, b) => {
      if (!sortKey) return 0;
      const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
      return sortDir === "asc" ? diff : -diff;
    });

  if (!["master", "backoffice"].includes(userRole)) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-heading font-semibold text-foreground">Acesso restrito</h2>
        <p className="text-sm text-muted-foreground mt-1">A aba de Fechamentos é exclusiva para master e operadores.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Fechamentos</h1>
          <p className="text-sm text-muted-foreground mt-1">Acompanhe e edite os negócios efetivados</p>
        </div>
        <span className="text-xs font-medium text-muted-foreground bg-muted/50 border border-border rounded-full px-3 py-1">
          {filtered.length} fechamento{filtered.length === 1 ? "" : "s"}
        </span>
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
        prepostos={prepostos}
        prepostoFilter={prepostoFilter}
        onPrepostoFilter={setPrepostoFilter}
      />

      <PeriodFilter value={periodKey} onChange={setPeriodKey} customRange={customRange} onCustomRangeChange={setCustomRange} />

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
          hideCommission={userRole !== "master"}
          onSubmit={handleEditSubmit}
        />
      )}
    </div>
  );
}