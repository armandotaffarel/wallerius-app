import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { RefreshCw, AlertTriangle, Clock, CheckCircle, Calendar, TrendingUp, ChevronRight, Search, Trash2, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import StatusBadge from "../components/shared/StatusBadge";
import SortableTh from "../components/shared/SortableTh";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import GoogleCalendarSyncButton from "@/components/renewals/GoogleCalendarSyncButton";
import { exportToCsv } from "@/lib/exportCsv";
import { getUserDisplayName } from "@/lib/userDisplay";

const PRIORITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
const PRIORITY_LABELS = { critical: "Crítico", high: "Alta", medium: "Média", low: "Baixa" };
const PRIORITY_COLORS = {
  critical: "text-red-400 bg-red-500/10 border-red-500/20",
  high: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  medium: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  low: "text-slate-400 bg-slate-500/10 border-slate-500/20",
};

const STATUS_OPTIONS = ["pending", "in_progress", "renewed", "lost", "cancelled"];
const STATUS_LABELS = { pending: "Pendente", in_progress: "Em Andamento", renewed: "Renovada", lost: "Perdida", cancelled: "Cancelada" };

const fmt = v => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function PriorityBadge({ priority }) {
  return (
    <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${PRIORITY_COLORS[priority] || PRIORITY_COLORS.low}`}>
      {PRIORITY_LABELS[priority] || priority}
    </span>
  );
}

export default function Renewals() {
  const { user, userRole } = useOutletContext();
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [renewals, setRenewals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);
  const [salespeople, setSalespeople] = useState([]);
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

  const loadSalespeople = async () => {
    if (userRole !== "master" && userRole !== "backoffice") return;
    const res = await base44.functions.invoke("listUsersByRole", { role: "vendedor" });
    setSalespeople(res.data?.users || []);
  };

  const load = async () => {
    setLoading(true);
    let data = await base44.entities.Renewal.list("-expiry_date", 300);

    // Recalculate days_to_expiry live
    data = data.map(r => ({
      ...r,
      days_to_expiry: r.expiry_date
        ? Math.ceil((new Date(r.expiry_date) - new Date()) / (1000 * 60 * 60 * 24))
        : null,
    }));

    // Filter by salesperson if not admin/master
    if (userRole === "vendedor") {
      data = data.filter(r => r.responsible_email === user?.email);
    }

    setRenewals(data);
    setLoading(false);
  };

  useEffect(() => { load(); loadSalespeople(); }, []);

  const handleStatusChange = async (renewal, newStatus) => {
    setUpdatingId(renewal.id);
    await base44.entities.Renewal.update(renewal.id, { status: newStatus });
    setRenewals(prev => prev.map(r => r.id === renewal.id ? { ...r, status: newStatus } : r));
    setUpdatingId(null);
  };

  const handleResponsibleChange = async (renewal, email) => {
    setUpdatingId(renewal.id);
    await base44.entities.Renewal.update(renewal.id, { responsible_email: email });
    setRenewals(prev => prev.map(r => r.id === renewal.id ? { ...r, responsible_email: email } : r));
    setUpdatingId(null);
  };

  const responsibleLabel = (email) => {
    if (!email) return "Não atribuído";
    const found = salespeople.find(s => s.email === email);
    return found ? getUserDisplayName(found) : email;
  };

  const handleDelete = (renewal) => {
    requestDeleteConfirmation(async () => {
      await base44.entities.Renewal.delete(renewal.id);
      setRenewals(prev => prev.filter(r => r.id !== renewal.id));
    }, `Excluir a renovação de ${renewal.client_name || renewal.policy_number || ""}? Esta ação não pode ser desfeita.`);
  };

  // Filtered + sorted
  const filtered = renewals
    .filter(r => {
      const matchSearch = !search ||
        r.client_name?.toLowerCase().includes(search.toLowerCase()) ||
        r.policy_number?.toLowerCase().includes(search.toLowerCase());
      const matchStatus = filterStatus === "all" || r.status === filterStatus;
      const matchPriority = filterPriority === "all" || r.priority === filterPriority;
      return matchSearch && matchStatus && matchPriority;
    })
    .sort((a, b) => {
      if (sortKey) {
        const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
        return sortDir === "asc" ? diff : -diff;
      }
      return (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
    });

  // This month renewals
  const now = new Date();
  const thisMonthRenewals = renewals.filter(r => {
    if (!r.expiry_date) return false;
    const d = new Date(r.expiry_date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });

  // Next month
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const nextMonthRenewals = renewals.filter(r => {
    if (!r.expiry_date) return false;
    const d = new Date(r.expiry_date);
    return d.getFullYear() === nextMonth.getFullYear() && d.getMonth() === nextMonth.getMonth();
  });

  const handleExport = () => {
    const rows = filtered.map(r => ({
      "Apólice": r.policy_number || "",
      "Cliente": r.client_name || "",
      "Seguradora": r.insurer || "",
      "Ramo": r.insurance_line || "",
      "Prêmio": r.premium || 0,
      "Vencimento": r.expiry_date || "",
      "Dias para Vencer": r.days_to_expiry ?? "",
      "Prioridade": PRIORITY_LABELS[r.priority] || r.priority || "",
      "Status": STATUS_LABELS[r.status] || r.status || "",
      "Responsável": r.responsible_email || "",
    }));
    exportToCsv(`renovacoes_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  const critical = renewals.filter(r => r.priority === "critical" && r.status === "pending");
  const inProgress = renewals.filter(r => r.status === "in_progress");
  const premiumAtRisk = filtered.filter(r => r.status !== "renewed" && r.status !== "lost").reduce((s, r) => s + (r.premium || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Renovações</h1>
          <p className="text-sm text-muted-foreground mt-1">Acompanhe as apólices com vencimento próximo</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Exportar
          </Button>
          <GoogleCalendarSyncButton />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: AlertTriangle, label: "Críticas (pendentes)", value: critical.length, color: "text-red-400 bg-red-500/10" },
          { icon: Calendar, label: "Vencem este mês", value: thisMonthRenewals.length, color: "text-amber-400 bg-amber-500/10" },
          { icon: Clock, label: "Vencem mês seguinte", value: nextMonthRenewals.length, color: "text-blue-400 bg-blue-500/10" },
          { icon: TrendingUp, label: "Prêmio em risco", value: fmt(premiumAtRisk), color: "text-primary bg-primary/10" },
        ].map(k => (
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

      {/* Month breakdown */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Este mês — {now.toLocaleString("pt-BR", { month: "long" })}
          </p>
          {thisMonthRenewals.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhuma renovação este mês.</p>
          ) : (
            <div className="space-y-2">
              {thisMonthRenewals.map(r => (
                <div key={r.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{r.client_name}</p>
                    <p className="text-[11px] text-muted-foreground">{r.expiry_date ? new Date(r.expiry_date).toLocaleDateString("pt-BR") : "-"}</p>
                  </div>
                  <PriorityBadge priority={r.priority} />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Próximo mês — {nextMonth.toLocaleString("pt-BR", { month: "long" })}
          </p>
          {nextMonthRenewals.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhuma renovação no mês seguinte.</p>
          ) : (
            <div className="space-y-2">
              {nextMonthRenewals.map(r => (
                <div key={r.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{r.client_name}</p>
                    <p className="text-[11px] text-muted-foreground">{r.expiry_date ? new Date(r.expiry_date).toLocaleDateString("pt-BR") : "-"}</p>
                  </div>
                  <PriorityBadge priority={r.priority} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Buscar cliente ou apólice..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50 h-9 text-sm" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40 bg-muted/50 h-9 text-sm"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterPriority} onValueChange={setFilterPriority}>
          <SelectTrigger className="w-36 bg-muted/50 h-9 text-sm"><SelectValue placeholder="Prioridade" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="critical">Crítica</SelectItem>
            <SelectItem value="high">Alta</SelectItem>
            <SelectItem value="medium">Média</SelectItem>
            <SelectItem value="low">Baixa</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Apólice", "Cliente", "Seguradora"].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                  <SortableTh label="Prêmio" sortKey="premium" activeKey={sortKey} direction={sortDir} onSort={handleSort} align="right" />
                  {["Vencimento", "Dias", "Prioridade", "Corretor/Vendedor", "Status", ""].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => {
                  const overdue = r.days_to_expiry !== null && r.days_to_expiry < 0;
                  const dueSoon = !overdue && r.days_to_expiry !== null && r.days_to_expiry <= 7 && !["renewed", "lost", "cancelled"].includes(r.status);
                  const rowHighlight = overdue && !["renewed", "lost", "cancelled"].includes(r.status)
                    ? "bg-destructive/10 hover:bg-destructive/15"
                    : dueSoon
                      ? "bg-chart-3/10 hover:bg-chart-3/15"
                      : "hover:bg-muted/20";
                  return (
                    <tr key={r.id} className={`border-b border-border/50 transition-colors ${rowHighlight}`}>
                      <td className="px-4 py-3 text-xs font-mono text-foreground">{r.policy_number || "-"}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{r.client_name || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground hidden md:table-cell">{r.insurer || "-"}</td>
                      <td className="px-4 py-3 text-sm font-medium text-foreground text-right">{fmt(r.premium)}</td>
                      <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                        {r.expiry_date ? new Date(r.expiry_date).toLocaleDateString("pt-BR") : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span className={r.days_to_expiry !== null && r.days_to_expiry <= 7 ? "text-red-400 font-bold" : r.days_to_expiry !== null && r.days_to_expiry <= 30 ? "text-amber-400 font-semibold" : "text-muted-foreground"}>
                          {r.days_to_expiry !== null ? (overdue ? `Vencida (${Math.abs(r.days_to_expiry)}d)` : `${r.days_to_expiry}d`) : "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3"><PriorityBadge priority={r.priority} /></td>
                      <td className="px-4 py-3">
                        {(userRole === "master" || userRole === "backoffice") ? (
                          <Select
                            value={r.responsible_email || ""}
                            onValueChange={(v) => handleResponsibleChange(r, v)}
                            disabled={updatingId === r.id}
                          >
                            <SelectTrigger className="bg-muted/30 h-7 text-xs w-40 border-border/50">
                              <SelectValue placeholder="Não atribuído">{responsibleLabel(r.responsible_email)}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {salespeople.map(s => (
                                <SelectItem key={s.email} value={s.email} className="text-xs">{getUserDisplayName(s)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-xs font-medium text-foreground">{responsibleLabel(r.responsible_email)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={r.status}
                          onValueChange={(v) => handleStatusChange(r, v)}
                          disabled={updatingId === r.id}
                        >
                          <SelectTrigger className="bg-muted/30 h-7 text-xs w-36 border-border/50">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s} className="text-xs">{STATUS_LABELS[s]}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => handleDelete(r)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {renewals.length === 0 ? "Nenhuma renovação cadastrada. As renovações são criadas automaticamente ao registrar apólices." : "Nenhum resultado para os filtros aplicados."}
            </div>
          )}
        </div>
      )}
    </div>
  );
}