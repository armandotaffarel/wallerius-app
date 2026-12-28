import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { DollarSign } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import ClosingsTable from "@/components/closings/ClosingsTable";
import ClosingsFilters from "@/components/closings/ClosingsFilters";
import ClosingRegistrationDialog from "@/components/quoteprocess/ClosingRegistrationDialog";
import PeriodFilter from "@/components/shared/PeriodFilter";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";
import { createProductionFilter } from "@/lib/productionEligibility";

export default function Closings() {
  const { userRole } = useOutletContext();
  const { toast } = useToast();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [salespersonFilter, setSalespersonFilter] = useState("all");
  const [insurerFilter, setInsurerFilter] = useState("all");
  const [prepostoFilter, setPrepostoFilter] = useState("all");
  const [resellerFilter, setResellerFilter] = useState("all");
  const [editQuote, setEditQuote] = useState(null);
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("desc");
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });

  // Atalho da Central de Vendedores: ?seller=<email>&period=<preset> abre os
  // fechamentos já filtrados pelo vendedor clicado e pelo período informado.
  const [sellerParam] = useState(() => new URLSearchParams(window.location.search).get("seller"));
  const [prepostoIdParam] = useState(() => new URLSearchParams(window.location.search).get("preposto_id"));
  const [periodParam] = useState(() => new URLSearchParams(window.location.search).get("period"));
  useEffect(() => {
    if (periodParam && periodParam !== "all") setPeriodKey(periodParam);
  }, [periodParam]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(d => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };
  // Ordenação alfabética dedicada para Cliente (não-numérica).
  const handleSortClient = () => {
    if (sortKey === "client_name") {
      setSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey("client_name");
      setSortDir("asc");
    }
  };
  // Ciclar filtro: "all" → v1 → v2 → ... → "all". Lista deve estar ordenada.
  const cycleFilter = (current, list) => {
    if (!list.length) return "all";
    if (current === "all" || !current) return list[0];
    const idx = list.indexOf(current);
    if (idx === -1 || idx === list.length - 1) return "all";
    return list[idx + 1];
  };
  const handleCycleVendedor = () => setSalespersonFilter(cycleFilter(salespersonFilter, salespeople));
  const handleCycleSeguradora = () => setInsurerFilter(cycleFilter(insurerFilter, insurers));
  const handleCycleRevenda = () => setResellerFilter(cycleFilter(resellerFilter, resellers));

  const load = async () => {
    setLoading(true);
    const [quoteData, policyData, usersRes, resellerData, movements] = await Promise.all([
      base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500),
      base44.entities.Policy.list("-start_date", 1000),
      base44.functions.invoke("listAllUsersBasic", {}),
      base44.entities.Reseller.list("-created_date", 500),
      base44.entities.PolicyMovement.list("-created_date", 3000),
    ]);
    const countsAsProduction = createProductionFilter(movements, policyData);
    // Mapa e-mail -> nome de exibição atual (apelido > nome cadastrado > nome da conta), para não depender
    // do texto de vendedor gravado no momento do fechamento (que pode estar desatualizado ou divergente).
    const userMap = {};
    (usersRes?.data?.users || []).forEach((u) => {
      userMap[u.email] = u.nickname || u.display_name || u.full_name;
    });
    const resolveName = (email, fallbackName) => (email && userMap[email]) || fallbackName || email || "Não atribuído";
    // Mapa reseller_id -> nome da revenda (para a coluna Revenda e o ciclo por revenda no cabeçalho).
    const resellerMap = {};
    (resellerData || []).forEach((r) => { resellerMap[r.id] = r.name; });

    // Apólices registradas pelo fluxo do sistema ou importadas via Excel também são negócios fechados.
    // Políticas importadas via Excel (prefixos FCH- e LEG-) usam o início de vigência (start_date) como
    // data base de "fechamento"; apólices emitidas pelo sistema continuam usando created_date, já que o
    // registro foi criado no momento certo e o start_date é a vigência (pode diferir da data real do fechamento).
    const policiesAsClosings = policyData.filter(countsAsProduction).map((p) => {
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
        reseller_name: resellerMap[p.reseller_id] || null,
        net_premium: p.net_premium || p.premium || 0,
        total_premium: p.premium || p.net_premium || 0,
        installments_count: null,
        closing_coverage_start: p.start_date,
        effectuated_at: p.created_date,
        // Coluna "Data Fechamento": data real do registro (importados usam a vigência da planilha).
        display_closing_date: isImportedExcel ? (p.start_date || p.created_date) : p.created_date,
        // Período (mês atual, presets e personalizado) segue o INÍCIO DE VIGÊNCIA — mesmo critério
        // da Central de Vendedores, para os totais das duas telas baterem.
        base_closing_date: p.start_date || p.created_date,
      };
    });
    // effectuated_at só existe em processos fechados após a introdução do campo; para registros
    // antigos, usamos updated_date como melhor aproximação da data real do fechamento.
    const quotesResolved = quoteData.filter(countsAsProduction).map((q) => ({
      ...q,
      preposto_id: q.preposto_id || null,
      reseller_name: resellerMap[q.reseller_id] || null,
      salesperson_name: resolveName(q.salesperson_email, q.salesperson_name),
      // Fallback em 2 níveis: efetivação → início de vigência → última atualização.
      // Sem o fallback de vigência, registros antigos sem `effectuated_at` caem só em
      // `updated_date`, que pode ter sido regravada depois (e.g. uma edição reabre em
      // outro mês), jogando o fechamento no mês errado do filtro de período.
      effectuated_at: q.effectuated_at || q.closing_coverage_start || q.updated_date,
      display_closing_date: q.effectuated_at || q.closing_coverage_start || q.updated_date,
      // Período pelo início de vigência (mesmo critério da Central de Vendedores).
      base_closing_date: q.closing_coverage_start || q.effectuated_at || q.updated_date,
    }));
    // Atalho da Central de Vendedores: aplica o filtro de vendedor passado na
    // URL (?seller=<email>), resolvido para o nome de exibição usado na lista.
    // Para prepostos sem cadastro, usa ?preposto_id=<id> (a produção é atribuída
    // por preposto_id, não por nome nas colunas de preposto).
    if (sellerParam) {
      const resolved = userMap[sellerParam];
      if (resolved) setSalespersonFilter(resolved);
    }
    setQuotes([...quotesResolved, ...policiesAsClosings]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  // Subscrição realtime: quando qualquer negócio efetivado (Quote) ou Apólice é
  // alterado por outro usuário, recarrega os Fechamentos — mantém todos
  // sincronizados sem precisar recarregar a página manualmente.
  useEffect(() => {
    const reloadQuotes = async () => load();
    const unsubQuote = base44.entities.Quote.subscribe((ev) => { if (ev && ev.type) reloadQuotes(); });
    const unsubPolicy = base44.entities.Policy.subscribe((ev) => { if (ev && ev.type) reloadQuotes(); });
    const unsubMovement = base44.entities.PolicyMovement.subscribe((ev) => { if (ev && ev.type) reloadQuotes(); });
    return () => {
      if (typeof unsubMovement === "function") unsubMovement();
      if (typeof unsubQuote === "function") unsubQuote();
      if (typeof unsubPolicy === "function") unsubPolicy();
    };
  }, []);

  const handleEditSubmit = async (data) => {
    try {
      await base44.functions.invoke("quoteProcessAction", { action: "mark_effectuated", quote_id: editQuote.id, ...data });
      setEditQuote(null);
      await load();
      toast({ title: "Fechamento atualizado", description: "As alterações foram salvas e sincronizadas com todos os usuários." });
    } catch (err) {
      console.error("Erro ao atualizar fechamento:", err);
      toast({ title: "Erro ao atualizar", description: `Não foi possível salvar as alterações. ${err?.message || ""} Tente novamente.`, variant: "destructive" });
    }
  };

  const salespeople = useMemo(
    () => [...new Set(quotes.map((q) => q.salesperson_name).filter(Boolean))].sort(),
    [quotes]
  );
  // Normaliza nomes de seguradora para evitar duplicatas tipo "HDI" / "HDI SEGUROS":
  // remove sufixos redundantes (SEGUROS, SEGURO, S/A, S.A., BRASIL) e compara em caixa alta.
  const normalizeInsurer = (raw) =>
    String(raw || "")
      .trim()
      .toUpperCase()
      .replace(/\s+(SEGUROS?|SEGURO|SEGURADORA|S\/A|S\.A\.|BRASIL)$/i, "")
      .replace(/[.\-/]/g, "")
      .trim();
  const insurers = useMemo(() => {
    const canonToDisplay = new Map();
    const canonToCount = new Map();
    quotes.forEach((q) => {
      const raw = q.closed_insurer;
      if (!raw) return;
      const canon = normalizeInsurer(raw);
      if (!canon) return;
      canonToCount.set(canon, (canonToCount.get(canon) || 0) + 1);
      const cur = canonToDisplay.get(canon);
      // Mantém a forma mais curta como rótulo canônico ("HDI" em vez de "HDI SEGUROS").
      if (!cur || raw.length < cur.length) canonToDisplay.set(canon, raw);
    });
    return Array.from(canonToDisplay.entries())
      .map(([canon, display]) => display)
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [quotes]);
  const prepostos = useMemo(
    () => [...new Set(quotes.flatMap((q) => [q.preposto1_vendedor_name, q.preposto2_vendedor_name]).filter(Boolean))].sort(),
    [quotes]
  );
  const resellers = useMemo(
    () => [...new Set(quotes.map((q) => q.reseller_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [quotes]
  );

  const periodRange = getPeriodRange(periodKey, customRange);
  const term = search.trim().toLowerCase();
  const filtered = quotes
    .filter((q) => !term || q.client_name?.toLowerCase().includes(term) || q.process_number?.includes(term))
    .filter((q) => salespersonFilter === "all" || q.salesperson_name === salespersonFilter)
    .filter((q) => insurerFilter === "all" || normalizeInsurer(q.closed_insurer) === normalizeInsurer(insurerFilter))
    .filter((q) => !prepostoIdParam || q.preposto_id === prepostoIdParam)
    .filter((q) => prepostoFilter === "all" || q.preposto1_vendedor_name === prepostoFilter || q.preposto2_vendedor_name === prepostoFilter)
    .filter((q) => resellerFilter === "all" || q.reseller_name === resellerFilter)
    .filter((q) => isDateInRange(q.base_closing_date || q.effectuated_at, periodRange))
    .sort((a, b) => {
      if (!sortKey) return 0;
      if (sortKey === "client_name") {
        const cmp = String(a.client_name || "").localeCompare(String(b.client_name || ""), "pt-BR");
        return sortDir === "asc" ? cmp : -cmp;
      }
      const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
      return sortDir === "asc" ? diff : -diff;
    });

  // Vendedores agora podem visualizar a aba Fechamentos (somente leitura), sem os
  // valores de comissão. A edição continua restrita ao master — somente ele manipula
  // os campos financeiros do fechamento.
  const isReadOnly = userRole !== "master";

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
        <ClosingsTable
          quotes={filtered}
          onEdit={setEditQuote}
          userRole={userRole}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          onSortClient={handleSortClient}
          onCycleVendedor={handleCycleVendedor}
          onCycleSeguradora={handleCycleSeguradora}
          onCycleRevenda={handleCycleRevenda}
          salespersonFilter={salespersonFilter}
          insurerFilter={insurerFilter}
          resellerFilter={resellerFilter}
          readOnly={isReadOnly}
        />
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