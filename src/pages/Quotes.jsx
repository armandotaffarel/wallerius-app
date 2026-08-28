import { useState, useEffect } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { Plus, Search, Download, List, KanbanSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/shared/StatusBadge";
import { exportToCsv } from "@/lib/exportCsv";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import QuoteRequestsQueue from "@/components/quotes/QuoteRequestsQueue";
import QuotesTable from "@/components/quotes/QuotesTable";
import QuoteKanbanBoard from "@/components/vendas/QuoteKanbanBoard";
import NewQuoteKanbanDialog from "@/components/vendas/NewQuoteKanbanDialog";
import NewWalletRenewalDialog from "@/components/quotes/NewWalletRenewalDialog";
import { cn } from "@/lib/utils";
import PeriodFilter from "@/components/shared/PeriodFilter";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";
import { getUserDisplayName } from "@/lib/userDisplay";

export default function Quotes() {
  const { user, userRole } = useOutletContext();
  const navigate = useNavigate();
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [quickFilter, setQuickFilter] = useState(null);
  const [userMap, setUserMap] = useState({});
  const [loadError, setLoadError] = useState(false);
  const [kanbanDialogOpen, setKanbanDialogOpen] = useState(false);
  const [walletDialogOpen, setWalletDialogOpen] = useState(false);
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [viewMode, setViewMode] = useState("lista"); // 'lista' | 'kanban'
  // Filtros compartilhados entre Lista e Kanban — mantêm-se ativos ao alternar
  // a visualização. `corretor` filtra por `salesperson_email`. A lista de
  // vendedores vem do backend `listUsersByRole` para ligar nome → e-mail.
  const [vendedorEmail, setVendedorEmail] = useState("");
  const [vendedores, setVendedores] = useState([]);

  const isOperator = userRole === "backoffice" || userRole === "master";

  const FINALIZADAS_STATUSES = ["apolice_emitida", "negocio_perdido", "cancelada"];
  const FECHADAS_STATUSES = ["negocio_efetivado"];
  // Cotações com fechamento registrado (negocio_efetivado) saem da lista "Todas" e ficam
  // disponíveis apenas na aba "Cotações Fechadas", tanto para registros antigos quanto novos.
  const HIDDEN_FROM_ALL_STATUSES = [...FINALIZADAS_STATUSES, ...FECHADAS_STATUSES];
  const DUE_SOON_MS = 3 * 24 * 60 * 60 * 1000; // 3 dias

  const QUICK_FILTERS = [
    { key: "solicitadas", label: "Cotações Solicitadas" },
    { key: "negociacao", label: "Em Negociação", statuses: ["em_negociacao_seguradora", "em_negociacao"] },
    { key: "pendentes", label: "Pendentes", statuses: ["pendencia_informacoes", "revisao_solicitada", "pendencia_transmissao"] },
    { key: "fechadas", label: "Cotações Fechadas", statuses: FECHADAS_STATUSES },
    { key: "finalizadas", label: "Finalizadas", statuses: FINALIZADAS_STATUSES },
    { key: "carteira", label: "Renovações de Carteira" },
  ];

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const data = await base44.entities.Quote.list("-created_date", 300);
      setQuotes(data);
    } catch (e) {
      setLoadError(true);
      setLoading(false);
      return;
    }
    setLoading(false);

    // Best-effort only: nickname lookup must never block the quotes list from loading
    // (User.list() can be permission-restricted for some roles).
    if (user?.role === "master" || user?.role === "backoffice") {
      try {
        const users = await base44.entities.User.list();
        setUserMap(Object.fromEntries(users.map((u) => [u.email, u.nickname || u.display_name || u.full_name])));
      } catch (e) {
        // ignore - table falls back to salesperson_name/operator_name already stored on the quote
      }
    }
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  // Atualiza a lista silenciosamente a cada 1 minuto, sem exibir o spinner de
  // carregamento, para detectar novas cotações ou mudanças de status sem
  // interromper a navegação do usuário.
  useEffect(() => {
    const interval = setInterval(() => {
      base44.entities.Quote.list("-created_date", 300).then(setQuotes).catch(() => {});
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Lista de vendedores para o filtro de corretor (compartilhado Lista/Kanban).
  // Best-effort: falhas de permissão não bloqueiam a renderização do quadro.
  useEffect(() => {
    base44.functions.invoke("listUsersByRole", { role: "vendedor" })
      .then((res) => setVendedores(res.data?.users || []))
      .catch(() => {});
  }, []);

  // Criação unificada (operadores e vendedores): recebe o payload rico do
  // NewQuoteKanbanDialog (ramo + cliente + vendedor + escolha de operador).
  const handleCreate = async ({ type, client_name, salesperson_email, salesperson_name, self_operator, operator_email, operator_name }) => {
    setCreating(true);
    try {
      const res = await base44.functions.invoke("quoteProcessAction", {
        action: "create",
        type: type || "A definir",
        ...(client_name ? { client_name } : {}),
        ...(salesperson_email ? { salesperson_email, salesperson_name } : {}),
        ...(self_operator ? { self_operator: true } : {}),
        ...(operator_email ? { operator_email, operator_name } : {}),
      });
      if (res.data?.quote) navigate(`/quote-process?id=${res.data.quote.id}`);
    } finally {
      setCreating(false);
      setKanbanDialogOpen(false);
    }
  };

  // Renovação de carteira: mesmo processo Quote (origem=renovacao_carteira), mas com
  // apólice anterior (nº, seguradora, vigência, prêmio e anexo) registrada na criação.
  const handleCreateWalletRenewal = async (payload) => {
    setCreating(true);
    try {
      const res = await base44.functions.invoke("quoteProcessAction", { action: "create", ...payload });
      if (res.data?.quote) navigate(`/quote-process?id=${res.data.quote.id}`);
    } finally {
      setCreating(false);
      setWalletDialogOpen(false);
    }
  };

  const handleNewQuoteClick = () => setKanbanDialogOpen(true);

  const handleDelete = (quote) => {
    requestDeleteConfirmation(async () => {
      await base44.entities.Quote.delete(quote.id);
      setQuotes((prev) => prev.filter((q) => q.id !== quote.id));
    }, `Excluir o processo ${quote.process_number || ""}? Esta ação não pode ser desfeita.`);
  };

  const activeQuickFilter = QUICK_FILTERS.find((f) => f.key === quickFilter);
  const periodRange = getPeriodRange(periodKey, customRange);

  const term = search.trim().toLowerCase();
  const numericTerm = term.replace("#", "");
  const filtered = quotes.filter((q) => {
    // Renovações de carteira (origem=renovacao_carteira) ficam isoladas: aparecem
    // exclusivamente na aba "Renovações de Carteira" e nunca nas demais abas,
    // mantendo o histórico separado das cotações automáticas (mesmo quando fechadas).
    if (quickFilter === "carteira") {
      if (q.origem !== "renovacao_carteira") return false;
    } else {
      if (q.origem === "renovacao_carteira") return false;
    }
    if (activeQuickFilter?.statuses && !activeQuickFilter.statuses.includes(q.status)) return false;
    if (!activeQuickFilter && quickFilter === null && HIDDEN_FROM_ALL_STATUSES.includes(q.status)) return false;
    if (vendedorEmail && q.salesperson_email !== vendedorEmail) return false;
    // Métricas de "fechamento" (cotações fechadas) devem usar a data de "fechamento"
    // da cotação (effectuated_at) como base, com fallback para o início de vigência
    // (closing_coverage_start) em registros legados sem effectuated_at — alinhado à
    // tela de Fechamentos e ao Relatório de Cotações Fechadas. O Dashboard usa a
    // vigência como base (via quoteToPolicyLike.js), então fechamento e vigência
    // são bases distintas e divergentes por design: aqui só alinhamos as telas de
    // fechamento entre si. Em andamento (sem efetivação/vigência) mantém created_date.
    const isFechada = q.status === "negocio_efetivado";
    const periodRef = isFechada
      ? (q.effectuated_at || q.closing_coverage_start || q.updated_date || q.created_date)
      : q.created_date;
    if (!isDateInRange(periodRef, periodRange)) return false;
    if (!term) return true;
    return (
      q.process_number?.includes(numericTerm) ||
      q.process_number === numericTerm.padStart(7, "0") ||
      q.client_name?.toLowerCase().includes(term) ||
      q.client_cpf_cnpj?.toLowerCase().includes(term) ||
      q.salesperson_email?.toLowerCase().includes(term) ||
      q.reseller_id?.toLowerCase().includes(term) ||
      q.operator_email?.toLowerCase().includes(term) ||
      q.type?.toLowerCase().includes(term) ||
      q.insurer?.toLowerCase().includes(term) ||
      q.status?.toLowerCase().includes(term)
    );
  });

  const closingDateOf = (q) => q.effectuated_at || q.closing_coverage_start || q.updated_date;

  // Na aba "Cotações Fechadas", ordena pela data do fechamento (efetivação),
  // e não pela vigência ou pela data de criação do processo.
  const sorted = quickFilter === "fechadas"
    ? [...filtered].sort((a, b) => new Date(closingDateOf(b) || 0) - new Date(closingDateOf(a) || 0))
    : filtered;

  const fmt = (v) => (v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-");

  const handleExport = () => {
    const rows = sorted.map((q) => ({
      "Processo": q.process_number || "",
      "Cliente": q.client_name || "",
      "CPF/CNPJ": q.client_cpf_cnpj || "",
      "Ramo": q.type || "",
      "Seguradora": q.insurer || "",
      "Prêmio Estimado": q.premium_estimate || 0,
      "Prêmio Líquido": q.net_premium || 0,
      "Prêmio Total": q.total_premium || 0,
      "Vendedor": q.salesperson_name || q.salesperson_email || "",
      "Operador": q.operator_name || q.operator_email || "",
      "Status": q.status || "",
      "Prioridade": q.priority || "",
      "Atualizado em": q.updated_date ? new Date(q.updated_date).toLocaleDateString("pt-BR") : "",
    }));
    exportToCsv(`cotacoes_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="space-y-6 -m-6 lg:-m-8 p-6 lg:p-8 bg-white min-h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Cotações</h1>
          <p className="text-sm text-muted-foreground mt-1">{viewMode === "kanban" && quickFilter !== "solicitadas" ? "Arraste as cotações entre as etapas de negociação" : quickFilter === "solicitadas" ? "Fila de atribuição, cotação e transmissão" : `${filtered.length} processos`}</p>
        </div>
        <div className="flex items-center gap-2">
          {quickFilter !== "solicitadas" && (
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/30 p-0.5">
              <button
                onClick={() => setViewMode("lista")}
                className={cn(
                  "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium transition-colors",
                  viewMode === "lista" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
                title="Visão em lista"
              >
                <List className="h-3.5 w-3.5" /> Lista
              </button>
              <button
                onClick={() => setViewMode("kanban")}
                className={cn(
                  "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium transition-colors",
                  viewMode === "kanban" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
                title="Visão em Kanban"
              >
                <KanbanSquare className="h-3.5 w-3.5" /> Kanban
              </button>
            </div>
          )}
          {quickFilter !== "solicitadas" && viewMode === "lista" && (
            <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
              <Download className="h-4 w-4 mr-2" /> Exportar
            </Button>
          )}
          <Button variant="outline" onClick={() => setWalletDialogOpen(true)} disabled={creating}>
            <Plus className="h-4 w-4 mr-2" /> Renovação de Carteira
          </Button>
          <Button onClick={handleNewQuoteClick} disabled={creating} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> {creating ? "Criando..." : "Nova Cotação"}
          </Button>
        </div>
      </div>

      <NewQuoteKanbanDialog
        open={kanbanDialogOpen}
        onOpenChange={setKanbanDialogOpen}
        onCreated={handleCreate}
        isOperator={isOperator}
      />

      <NewWalletRenewalDialog
        open={walletDialogOpen}
        onOpenChange={setWalletDialogOpen}
        onCreated={handleCreateWalletRenewal}
        isOperator={isOperator}
      />

      {quickFilter !== "solicitadas" && viewMode === "lista" && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Pesquisar processo (número, cliente, CPF/CNPJ, vendedor, ramo...)" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
      )}

      {viewMode === "lista" && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={quickFilter === null ? "default" : "outline"}
            className={quickFilter === null ? "bg-primary text-primary-foreground h-7 px-3 text-xs" : "h-7 px-3 text-xs"}
            onClick={() => setQuickFilter(null)}
          >
            Todas
          </Button>
          {QUICK_FILTERS.map((f) => (
            <Button
              key={f.key}
              size="sm"
              variant={quickFilter === f.key ? "default" : "outline"}
              className={quickFilter === f.key ? "bg-primary text-primary-foreground h-7 px-3 text-xs" : "h-7 px-3 text-xs"}
              onClick={() => setQuickFilter(quickFilter === f.key ? null : f.key)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      )}

      {quickFilter !== "solicitadas" && viewMode === "lista" && (
        <div className="flex flex-wrap items-center gap-2">
          <Select value={vendedorEmail || "all"} onValueChange={(v) => setVendedorEmail(v === "all" ? "" : v)}>
            <SelectTrigger className="w-56 h-8 text-xs bg-muted/40"><SelectValue placeholder="Todos os corretores" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os corretores</SelectItem>
              {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
            </SelectContent>
          </Select>
          <PeriodFilter value={periodKey} onChange={setPeriodKey} customRange={customRange} onCustomRangeChange={setCustomRange} />
        </div>
      )}

      {quickFilter === "solicitadas" ? (
        <QuoteRequestsQueue user={user} userRole={userRole} />
      ) : viewMode === "kanban" ? (
        <QuoteKanbanBoard
          onOpenQuote={(q) => navigate(`/quote-process?id=${q.id}`)}
          vendedores={vendedores}
          vendedorEmail={vendedorEmail}
          setVendedorEmail={setVendedorEmail}
          periodKey={periodKey}
          setPeriodKey={setPeriodKey}
          customRange={customRange}
          setCustomRange={setCustomRange}
        />
      ) : loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : loadError ? (
        <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted-foreground">
          <p>Não foi possível carregar os processos.</p>
          <Button size="sm" variant="outline" onClick={load}>Tentar novamente</Button>
        </div>
      ) : (
        <QuotesTable quotes={sorted} userMap={userMap} closingDateMode={quickFilter === "fechadas"} carteiraMode={quickFilter === "carteira"} onOpen={(q) => navigate(`/quote-process?id=${q.id}`)} onDelete={handleDelete} />
      )}
    </div>
  );
}