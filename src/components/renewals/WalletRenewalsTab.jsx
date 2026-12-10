import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Download, Calendar, AlertTriangle, Clock, TrendingUp, Archive, CheckCircle2, XCircle, FileText, ChevronRight, Trash2, Send } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import StatusBadge from "@/components/shared/StatusBadge";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import NewWalletRenewalDialog from "@/components/quotes/NewWalletRenewalDialog";
import FinalizeTransmissionDialog from "@/components/renewals/FinalizeTransmissionDialog";
import { exportToCsv } from "@/lib/exportCsv";
import { getUserDisplayName } from "@/lib/userDisplay";

const fmt = (v) => (v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "R$ 0,00");
const DAY_MS = 86400000;
const CLOSED_STATUSES = ["transmitida", "apolice_emitida", "negocio_efetivado", "negocio_perdido", "cancelada"];
// Renovações em fechamento (negociação fechada, dados de fechamento, transmissão)
// permanecem na Carteira mesmo vencidas — estão sendo renovadas.
const CLOSING_IN_PROGRESS = ["negociacao_fechada", "dados_fechamento_pendente", "aguardando_transmissao", "atribuida_transmissao", "em_transmissao", "pendencia_transmissao"];
const EFETIVADA_STATUSES = ["negocio_efetivado", "apolice_emitida"];
const PERDIDA_STATUSES = ["negocio_perdido"];
const TRANSMITIDA_STATUSES = ["transmitida"];
const TRANSMISSION_PHASE = ["aguardando_transmissao", "atribuida_transmissao", "em_transmissao", "pendencia_transmissao", "transmitida"];

function parseLocalDate(s) {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function daysUntil(dateStr) {
  const d = parseLocalDate(dateStr);
  if (!d) return null;
  return Math.ceil((d - new Date()) / DAY_MS);
}

const SUB_VIEWS = [
  { key: "ativas", label: "Ativas" },
  { key: "arquivadas", label: "Arquivadas" },
];

// Aba "Renovações da Carteira": lista TODOS os processos Quote com
// origem=renovacao_carteira. Sub-pills filtram entre ativas (em andamento) e
// arquivadas (transmitidas/efetivadas/perdidas/canceladas).
export default function WalletRenewalsTab({ user, userRole }) {
  const navigate = useNavigate();
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subView, setSubView] = useState("ativas");
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("all");
  const [daysFilter, setDaysFilter] = useState("all");
  const [walletDialogOpen, setWalletDialogOpen] = useState(false);
  const [finalizeQuote, setFinalizeQuote] = useState(null);
  const [finalizeDialogOpen, setFinalizeDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [vendedores, setVendedores] = useState([]);
  const [vendedorEmail, setVendedorEmail] = useState("");
  const [userMap, setUserMap] = useState({});

  const isOperator = userRole === "master" || userRole === "backoffice";
  const isArchiveMode = subView === "arquivadas";
  const isSeller = userRole === "vendedor" || userRole === "preposto";
  const isMyCarteria = (q) => !!q && !!user?.email && (
    q.salesperson_email === user.email ||
    q.preposto_email === user.email ||
    q.preposto1_vendedor_email === user.email ||
    q.preposto2_vendedor_email === user.email
  );

  const load = async () => {
    setLoading(true);
    try {
      const data = await base44.entities.Quote.list("-created_date", 300);
      setQuotes(data.filter((q) => q.origem === "renovacao_carteira"));
    } finally {
      setLoading(false);
    }
    if (user?.role === "master" || user?.role === "backoffice") {
      try {
        const users = await base44.entities.User.list();
        setUserMap(Object.fromEntries(users.map((u) => [u.email, u.nickname || u.display_name || u.full_name])));
      } catch { /* fallback já cobre via salesperson_name */ }
    }
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  useEffect(() => {
    const unsubscribe = base44.entities.Quote.subscribe(() => {
      base44.entities.Quote.list("-created_date", 300)
        .then((data) => setQuotes(data.filter((q) => q.origem === "renovacao_carteira")))
        .catch(() => {});
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      base44.entities.Quote.list("-created_date", 300)
        .then((data) => setQuotes(data.filter((q) => q.origem === "renovacao_carteira")))
        .catch(() => {});
    }, 60 * 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    base44.functions.invoke("listUsersByRole", { role: "vendedor" })
      .then((res) => setVendedores(res.data?.users || []))
      .catch(() => {});
  }, []);

  const openFinalizeDialog = (q) => {
    setFinalizeQuote(q);
    setFinalizeDialogOpen(true);
  };

  const handleCreateWalletRenewal = async (payload) => {
    setCreating(true);
    try {
      const res = await base44.functions.invoke("quoteProcessAction", { action: "create", ...payload });
      if (res.data?.quote) {
        setWalletDialogOpen(false);
        navigate(`/processo-cotacao?id=${res.data.quote.id}`);
        return { ok: true };
      }
      // Barreira de duplicação/supressão retorna candidatos para validação.
      if (res.data?.error === "pending_auto_renewals" && res.data?.candidates) {
        return { ok: false, pendingCandidates: res.data.candidates };
      }
      return { ok: false, error: res.data?.error || "Falha ao criar processo" };
    } catch (e) {
      // O SDK usa axios, que lança erro em respostas não-2xx (ex.: 409). O
      // corpo da resposta vem em e.response.data — sem extrair isso, a
      // confirmação de "renovação em aberto" (409 com pending_auto_renewals)
      // nunca aparece, e o usuário só vê "Request failed with status code 409".
      const data = e?.response?.data || e?.data;
      if (data?.error === "pending_auto_renewals" && data?.candidates) {
        return { ok: false, pendingCandidates: data.candidates };
      }
      return { ok: false, error: data?.error || e?.message || "Falha ao criar processo" };
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = (quote) => {
    requestDeleteConfirmation(async () => {
      await base44.entities.Quote.delete(quote.id);
      setQuotes((prev) => prev.filter((q) => q.id !== quote.id));
    }, `Excluir o processo ${quote.process_number || ""}? Esta ação não pode ser desfeita.`);
  };

  const term = search.trim().toLowerCase();
  const statusFiltered = quotes.filter((q) =>
    isArchiveMode ? CLOSED_STATUSES.includes(q.status) : !CLOSED_STATUSES.includes(q.status)
  );

  const monthOptions = (() => {
    const map = new Map();
    statusFiltered.forEach((q) => {
      if (!q.prior_coverage_end) return;
      const d = parseLocalDate(q.prior_coverage_end);
      if (!d) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(".", "");
      if (!map.has(key)) map.set(key, label);
    });
    return Array.from(map.entries()).sort(([ka], [kb]) => ka.localeCompare(kb));
  })();

  const filtered = statusFiltered
    .filter((q) => {
      {
        const dPrior = daysUntil(q.prior_coverage_end);
        if (!CLOSED_STATUSES.includes(q.status) && !CLOSING_IN_PROGRESS.includes(q.status) && dPrior !== null && dPrior < 0) return false;
      }
      if (isSeller && !isMyCarteria(q)) return false;
      if (vendedorEmail && q.salesperson_email !== vendedorEmail) return false;
      const d = daysUntil(q.prior_coverage_end);
      if (monthFilter !== "all") {
        const dd = parseLocalDate(q.prior_coverage_end);
        if (!dd) return false;
        const key = `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, "0")}`;
        if (key !== monthFilter) return false;
      }
      if (daysFilter !== "all") {
        if (d === null) {
          if (daysFilter !== "nodate") return false;
        } else if (daysFilter === "overdue" && !(d < 0)) return false;
        else if (daysFilter === "7" && !(d >= 0 && d <= 7)) return false;
        else if (daysFilter === "15" && !(d >= 0 && d <= 15)) return false;
        else if (daysFilter === "30" && !(d >= 0 && d <= 30)) return false;
        else if (daysFilter === "future" && !(d > 30)) return false;
        else if (daysFilter === "nodate" && d !== null) return false;
      }
      if (!term) return true;
      return [
        q.process_number, q.client_name, q.client_cpf_cnpj, q.prior_policy_number,
        q.prior_insurer, q.type, q.salesperson_email, q.salesperson_name, q.status,
      ].some((v) => v && v.toLowerCase().includes(term));
    })
    .sort((a, b) => {
      const da = parseLocalDate(a.prior_coverage_end) || new Date(a.created_date || 0);
      const db = parseLocalDate(b.prior_coverage_end) || new Date(b.created_date || 0);
      return da - db;
    });

  const today = new Date();
  const activeQuotes = filtered;
  const due30 = activeQuotes.filter((q) => {
    const d = daysUntil(q.prior_coverage_end);
    return d !== null && d <= 30 && d >= 0;
  });
  const overdue = activeQuotes.filter((q) => {
    const d = daysUntil(q.prior_coverage_end);
    return d !== null && d < 0;
  });
  const premiumAtRisk = activeQuotes.reduce((s, q) => s + (q.prior_premium || 0), 0);
  const thisMonth = activeQuotes.filter((q) => {
    const d = parseLocalDate(q.prior_coverage_end);
    if (!d) return false;
    return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  });
  const archivedEfetivadas = filtered.filter((q) => EFETIVADA_STATUSES.includes(q.status)).length;
  const archivedPerdidas = filtered.filter((q) => PERDIDA_STATUSES.includes(q.status)).length;
  const archivedTransmitidas = filtered.filter((q) => TRANSMITIDA_STATUSES.includes(q.status)).length;

  const kpiCards = isArchiveMode
    ? [
      { icon: Archive, label: "Total arquivado", value: filtered.length, color: "text-muted-foreground bg-muted" },
      { icon: FileText, label: "Transmitidas (aguardando emissão)", value: archivedTransmitidas, color: "text-chart-4 bg-chart-4/10" },
      { icon: CheckCircle2, label: "Efetivadas", value: archivedEfetivadas, color: "text-secondary bg-secondary/10" },
      { icon: XCircle, label: "Perdidas", value: archivedPerdidas, color: "text-destructive bg-destructive/10" },
    ]
    : [
      { icon: Clock, label: "Vencendo (≤30d)", value: due30.length, color: "text-amber-500 bg-amber-500/10" },
      { icon: AlertTriangle, label: "Vencidas (abertas)", value: overdue.length, color: "text-destructive bg-destructive/10" },
      { icon: Calendar, label: "Vencem este mês", value: thisMonth.length, color: "text-primary bg-primary/10" },
      ...(isSeller ? [] : [{ icon: TrendingUp, label: "Prêmio em risco", value: fmt(premiumAtRisk), color: "text-secondary bg-secondary/10" }]),
    ];

  const handleExport = () => {
    const rows = filtered.map((q) => {
      const base = {
        "Processo": q.process_number || "",
        "Cliente": q.client_name || "",
        "Ramo": q.type || "",
        "Apólice Anterior": q.prior_policy_number || "",
        "Seguradora Anterior": q.prior_insurer || "",
        "Vencimento": q.prior_coverage_end || "",
        "Dias para Vencer": daysUntil(q.prior_coverage_end) ?? "",
        "Vendedor": userMap[q.salesperson_email] || q.salesperson_name || q.salesperson_email || "",
        "Status": q.status || "",
        "Gerado automaticamente": q.auto_renewal_generated ? "Sim" : "Não",
      };
      if (!isSeller) base["Prêmio anterior"] = q.prior_premium || 0;
      return base;
    });
    exportToCsv(`renovacoes_carteira_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-muted/40 rounded-lg border border-border">
          {SUB_VIEWS.map((sv) => (
            <button
              key={sv.key}
              onClick={() => setSubView(sv.key)}
              className={`px-3 h-8 rounded-md text-xs font-medium transition-colors ${
                subView === sv.key ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {sv.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Exportar
          </Button>
          {!isSeller && (
            <Button onClick={() => setWalletDialogOpen(true)} disabled={creating} className="bg-primary text-primary-foreground">
              <Plus className="h-4 w-4 mr-2" /> Nova Renovação de Carteira
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((k) => (
          <div key={k.label} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${k.color}`}>
              <k.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground leading-tight">{k.label}</p>
              <p className="text-lg font-heading font-bold text-foreground">{k.value}</p>
            </div>
          </div>
        ))}
      </div>

      {!isSeller && (
        <NewWalletRenewalDialog
          open={walletDialogOpen}
          onOpenChange={setWalletDialogOpen}
          onCreated={handleCreateWalletRenewal}
          isOperator={isOperator}
        />
      )}

      <FinalizeTransmissionDialog
        quote={finalizeQuote}
        open={finalizeDialogOpen}
        onOpenChange={(v) => {
          setFinalizeDialogOpen(v);
          if (!v) setFinalizeQuote(null);
        }}
        onSaved={load}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar processo, cliente, apólice anterior..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
        {!isArchiveMode && (
          <Select value={monthFilter} onValueChange={setMonthFilter}>
            <SelectTrigger className="w-44 h-9 text-sm bg-muted/40"><SelectValue placeholder="Vencimento (mês)" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os meses</SelectItem>
              {monthOptions.map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {!isArchiveMode && (
          <Select value={daysFilter} onValueChange={setDaysFilter}>
            <SelectTrigger className="w-44 h-9 text-sm bg-muted/40"><SelectValue placeholder="Dias para vencer" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os prazos</SelectItem>
              <SelectItem value="overdue">Vencidas</SelectItem>
              <SelectItem value="7">Até 7 dias</SelectItem>
              <SelectItem value="15">Até 15 dias</SelectItem>
              <SelectItem value="30">Até 30 dias</SelectItem>
              <SelectItem value="future">Mais de 30 dias</SelectItem>
              <SelectItem value="nodate">Sem vencimento</SelectItem>
            </SelectContent>
          </Select>
        )}
        {isOperator && (
          <Select value={vendedorEmail || "all"} onValueChange={(v) => setVendedorEmail(v === "all" ? "" : v)}>
            <SelectTrigger className="w-56 h-9 text-sm bg-muted/40"><SelectValue placeholder="Todos os corretores" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os corretores</SelectItem>
              {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {(monthFilter !== "all" || daysFilter !== "all") && (
          <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => { setMonthFilter("all"); setDaysFilter("all"); }}>
            Limpar filtros
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl py-14 text-center">
          <p className="text-sm text-muted-foreground">
            {isArchiveMode ? "Nenhuma renovação arquivada ainda." : "Nenhuma renovação de carteira ativa."}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {isArchiveMode
              ? "Processos transmitidos, efetivados, perdidos ou cancelados aparecerão automaticamente aqui."
              : 'Clique em "Nova Renovação de Carteira" para iniciar um processo. O sistema gerará a próxima automaticamente 30 dias antes de cada vencimento.'}
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {(isArchiveMode ? ["Processo", "Cliente", "Ramo", ...(isSeller ? [] : ["Prêmio Ant."]), "Seguradora Ant.", "Vencimento", "Vendedor", "Status", ""] : ["Processo", "Cliente", "Ramo", ...(isSeller ? [] : ["Prêmio Ant."]), "Seguradora Ant.", "Vencimento", "Dias", "Vendedor", "Status", ""]).map((h, i) => (
                    <th key={i} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => {
                  const d = daysUntil(q.prior_coverage_end);
                  const isClosed = CLOSED_STATUSES.includes(q.status);
                  const overdueRow = !isClosed && d !== null && d < 0;
                  const dueSoon = !isClosed && d !== null && d >= 0 && d <= 30;
                  return (
                    <tr key={q.id} className={`border-b border-border/50 transition-colors cursor-pointer hover:bg-muted/20 ${overdueRow ? "bg-destructive/10" : dueSoon ? "bg-chart-3/5" : ""}`} onClick={() => navigate(`/processo-cotacao?id=${q.id}`)}>
                      <td className="px-4 py-3 text-xs font-mono text-foreground whitespace-nowrap">
                        #{q.process_number || "-"}
                        {q.auto_renewal_generated && <span className="ml-2 text-[10px] text-muted-foreground uppercase">(auto)</span>}
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{q.type || "-"}</td>
                      {!isSeller && <td className="px-4 py-3 text-xs whitespace-nowrap">{fmt(q.prior_premium)}</td>}
                      <td className="px-4 py-3 text-xs text-muted-foreground">{q.prior_insurer || "-"}</td>
                      <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                        {q.prior_coverage_end ? parseLocalDate(q.prior_coverage_end).toLocaleDateString("pt-BR") : "-"}
                      </td>
                      {!isArchiveMode && (
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          {d === null ? "-" : (
                            <span className={d < 0 ? "text-destructive font-bold" : d <= 30 ? "text-amber-500 font-semibold" : "text-muted-foreground"}>
                              {d < 0 ? `Vencida (${Math.abs(d)}d)` : `${d}d`}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3 text-xs">
                        {userMap[q.salesperson_email] || q.salesperson_name || q.salesperson_email || "-"}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {TRANSMISSION_PHASE.includes(q.status) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 gap-1 text-primary hover:text-primary border-primary/30 hover:border-primary/50"
                              onClick={() => openFinalizeDialog(q)}
                              title="Finalizar transmissão direto da aba"
                            >
                              <Send className="h-3 w-3" /> <span className="hidden sm:inline">Transmissão</span>
                            </Button>
                          )}
                          {!isSeller && (
                            <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => handleDelete(q)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}