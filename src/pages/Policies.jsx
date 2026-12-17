import { useState, useEffect } from "react";
import { useOutletContext, useSearchParams, useLocation } from "react-router-dom";
import { Plus, Search, FileText, Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import PolicyFormDialog from "../components/policies/PolicyFormDialog";
import ImportPoliciesDialog from "../components/policies/ImportPoliciesDialog";
import MovementDialog from "@/components/postemission/MovementDialog";
import { Ban } from "lucide-react";
import StatusBadge from "../components/shared/StatusBadge";
import SortableTh from "../components/shared/SortableTh";
import { exportToCsv } from "@/lib/exportCsv";
import { logChange } from "@/lib/auditLog";
import { policyCommissionValue } from "@/lib/commissionCalc";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { updatePolicyRecord, isQuotePolicy } from "@/lib/policyRecord";
import { afterReset } from "@/lib/reportsDataFilters";
import { parseDateOnly, formatDateOnlyBR } from "@/lib/dateFormat";

// Auto-creates or updates a Renewal when a policy is saved
async function upsertRenewal(policy, salespersonEmail) {
  if (!policy.end_date || !policy.id) return;

  const _end = parseDateOnly(policy.end_date);
  const _today = new Date(); _today.setHours(0, 0, 0, 0);
  const daysToExpiry = Math.round((_end - _today) / 86400000);
  let priority = "low";
  if (daysToExpiry <= 7) priority = "critical";
  else if (daysToExpiry <= 30) priority = "high";
  else if (daysToExpiry <= 60) priority = "medium";

  // Check if renewal already exists for this policy
  const existing = await base44.entities.Renewal.filter({ policy_id: policy.id });
  const renewalData = {
    policy_id: policy.id,
    policy_number: policy.policy_number,
    client_name: policy.client_name,
    insurer: policy.insurer,
    insurance_line: policy.insurance_line,
    premium: policy.premium || 0,
    expiry_date: policy.end_date,
    days_to_expiry: daysToExpiry,
    priority,
    status: "pending",
    responsible_email: salespersonEmail || policy.salesperson_email || "",
    reseller_id: policy.reseller_id || "",
  };

  if (existing.length > 0) {
    await base44.entities.Renewal.update(existing[0].id, renewalData);
  } else {
    await base44.entities.Renewal.create(renewalData);
  }
}

export default function Policies() {
  const { user, userRole } = useOutletContext();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [resellers, setResellers] = useState([]);
  // Abertura vinda do Dashboard (ranking "Top 5 Revendas") já entra filtrada pela revenda escolhida.
  const [resellerFilter, setResellerFilter] = useState(location.state?.reseller_id || "todos");
  const [insurerFilter, setInsurerFilter] = useState("todos");
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");
  const [vigenciaFrom, setVigenciaFrom] = useState("");
  const [vigenciaTo, setVigenciaTo] = useState("");
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("desc");
  const canSeeValues = userRole === "master";
  const canEdit = ["master", "backoffice"].includes(userRole);
  const isCancelledStatus = (s) => ["cancelled", "cancelada_por_solicitacao", "cancelada_por_inadimplencia"].includes(s);
  const [cancelPolicy, setCancelPolicy] = useState(null);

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
    // Negócios fechados diretamente na aba Cotações (status "negocio_efetivado") não geram uma Apólice
    // formal, então são convertidos para o mesmo formato aqui para que prêmio, comissão e demais totais
    // desta página fiquem sempre batendo com Fechamentos e Comissões.
    const [data, effectuatedQuotes, resellersData] = await Promise.all([
      base44.entities.Policy.list("-created_date", 200),
      base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500),
      base44.entities.Reseller.list("-created_date", 100),
    ]);
    const merged = [...data, ...effectuatedQuotes.map(quoteToPolicyLike)]
      .filter(afterReset)
      .map(p => ({ ...p, commission_value: policyCommissionValue(p) }))
      .sort((a, b) => (b.created_date || "").localeCompare(a.created_date || ""));
    setPolicies(merged);
    setResellers(resellersData);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (form) => {
    let savedPolicy;
    if (editing) {
      savedPolicy = await updatePolicyRecord(editing, form);
      await logChange({ user, entityType: "policy", entityId: editing.id, recordLabel: form.policy_number, action: "update", oldData: editing, newData: form });
    } else {
      savedPolicy = await base44.entities.Policy.create({
        ...form,
        salesperson_email: form.salesperson_email || user?.email,
        salesperson_name: form.salesperson_name || user?.full_name || "",
      });
      await logChange({ user, entityType: "policy", entityId: savedPolicy.id, recordLabel: savedPolicy.policy_number, action: "create", newData: form });
    }
    // Auto-create/update renewal if end_date is set and policy is active
    if (savedPolicy?.end_date && form.status === "active" && !isQuotePolicy(savedPolicy)) {
      await upsertRenewal(savedPolicy, savedPolicy.salesperson_email || user?.email);
    }
    load();
    setEditing(null);
  };

  const filtered = policies
    .filter(p =>
      !search ||
      p.policy_number?.toLowerCase().includes(search.toLowerCase()) ||
      p.client_name?.toLowerCase().includes(search.toLowerCase())
    )
    .filter(p => resellerFilter === "todos" || p.reseller_id === resellerFilter)
    .filter(p => insurerFilter === "todos" || p.insurer === insurerFilter)
    .filter(p => !dueFrom || (p.end_date && p.end_date >= dueFrom))
    .filter(p => !dueTo || (p.end_date && p.end_date <= dueTo))
    .filter(p => !vigenciaFrom || (p.start_date && p.start_date >= vigenciaFrom))
    .filter(p => !vigenciaTo || (p.start_date && p.start_date <= vigenciaTo))
    .sort((a, b) => {
      if (!sortKey) return 0;
      const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
      return sortDir === "asc" ? diff : -diff;
    });

  const fmt = v => v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-";

  const activeForTotals = filtered.filter(p => !isCancelledStatus(p.status));
  const cancelledCount = filtered.length - activeForTotals.length;
  const totalNetPremium = activeForTotals.reduce((s, p) => s + (p.net_premium || 0), 0);
  const totalGrossPremium = activeForTotals.reduce((s, p) => s + (p.premium || 0), 0);
  const totalCommission = activeForTotals.reduce((s, p) => s + (p.commission_value || 0), 0);

  const daysToExpiry = (end_date) => {
    const d = parseDateOnly(end_date);
    if (!d) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return Math.round((d - today) / 86400000);
  };

  const handleExport = () => {
    const rows = filtered.map(p => ({
      "Nº Apólice": p.policy_number || "",
      "Cliente": p.client_name || "",
      "Seguradora": p.insurer || "",
      "Ramo": p.insurance_line || "",
      "Prêmio Líquido": p.net_premium || 0,
      "Prêmio Total": p.premium || 0,
      "Início Vigência": p.start_date || "",
      "Fim Vigência": p.end_date || "",
      "Status": p.status || "",
      "Taxa Comissão (%)": p.commission_rate || 0,
      ...(canSeeValues ? { "Valor Comissão": p.commission_value || 0 } : {}),
      "Vendedor": p.salesperson_email || "",
    }));
    exportToCsv(`apolices_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Apólices</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} apólices na carteira{cancelledCount > 0 ? ` · ${cancelledCount} cancelada(s) não somam nos totais` : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4 mr-2" /> Importar Excel
          </Button>
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Exportar
          </Button>
          <Button onClick={() => { setEditing(null); setOpen(true); }} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova Apólice
          </Button>
        </div>
      </div>

      {canSeeValues && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground">Prêmio Líquido Total</p>
            <p className="text-lg font-heading font-bold text-foreground mt-1">{fmt(totalNetPremium)}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground">Prêmio Total (Bruto)</p>
            <p className="text-lg font-heading font-bold text-foreground mt-1">{fmt(totalGrossPremium)}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground">Comissão Calculada</p>
            <p className="text-lg font-heading font-bold text-secondary mt-1">{fmt(totalCommission)}</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por nº apólice ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>

        <Select value={resellerFilter} onValueChange={setResellerFilter}>
          <SelectTrigger className="w-48 bg-muted/50 text-sm"><SelectValue placeholder="Revenda" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas as revendas</SelectItem>
            {resellers.map(r => (
              <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={insurerFilter} onValueChange={setInsurerFilter}>
          <SelectTrigger className="w-48 bg-muted/50 text-sm"><SelectValue placeholder="Seguradora" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas as seguradoras</SelectItem>
            {[...new Set(policies.map(p => p.insurer).filter(Boolean))].sort().map(ins => (
              <SelectItem key={ins} value={ins}>{ins}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground whitespace-nowrap">Vigência (início):</span>
          <Input type="date" value={vigenciaFrom} onChange={e => setVigenciaFrom(e.target.value)} className="w-36 bg-muted/50 text-sm" />
          <span className="text-xs text-muted-foreground">até</span>
          <Input type="date" value={vigenciaTo} onChange={e => setVigenciaTo(e.target.value)} className="w-36 bg-muted/50 text-sm" />
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground whitespace-nowrap">Vencimento:</span>
          <Input type="date" value={dueFrom} onChange={e => setDueFrom(e.target.value)} className="w-36 bg-muted/50 text-sm" />
          <span className="text-xs text-muted-foreground">até</span>
          <Input type="date" value={dueTo} onChange={e => setDueTo(e.target.value)} className="w-36 bg-muted/50 text-sm" />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">Nenhuma apólice na carteira ainda</p>
          <Button onClick={() => setOpen(true)} className="bg-primary text-primary-foreground">Adicionar primeira apólice</Button>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Nº Apólice", "Cliente", "Seguradora", "Ramo", "Vendedor"].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                  {canSeeValues && (
                    <>
                      <SortableTh label="Prêmio Líquido" sortKey="net_premium" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                      <SortableTh label="Prêmio Total" sortKey="premium" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                    </>
                  )}
                  <th className="text-center text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">% Comis.</th>
                  {canSeeValues && (
                    <SortableTh label="Comissão" sortKey="commission_value" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                  )}
                  {["Vencimento", "PDF", "Status"].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => {
                  const days = daysToExpiry(p.end_date);
                  const urgent = days !== null && days <= 30 && days >= 0;
                  return (
                    <tr
                      key={p.id}
                      className={`border-b border-border/50 hover:bg-muted/20 ${canEdit ? "cursor-pointer" : ""}`}
                      onClick={() => { if (canEdit) { setEditing(p); setOpen(true); } }}
                      title={canEdit ? "Ajustar apólice" : undefined}
                    >
                      <td className="px-4 py-3 font-mono text-xs text-foreground">{p.policy_number}</td>
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{p.client_name || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{p.insurer}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{p.insurance_line}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{p.salesperson_name || p.salesperson_email || "-"}</td>
                      {canSeeValues && (
                        <>
                          <td className="px-4 py-3 text-sm font-semibold text-foreground">{fmt(p.net_premium)}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{fmt(p.premium)}</td>
                        </>
                      )}
                      <td className="px-4 py-3 text-xs text-center text-muted-foreground">{p.commission_rate ? `${p.commission_rate}%` : "-"}</td>
                      {canSeeValues && (
                        <td className="px-4 py-3 text-sm font-semibold text-secondary">{fmt(p.commission_value)}</td>
                      )}
                      <td className="px-4 py-3 text-xs">
                        <span className={urgent ? "text-destructive font-bold" : "text-muted-foreground"}>
                          {p.end_date ? formatDateOnlyBR(p.end_date) : "-"}
                          {urgent && ` (${days}d)`}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {p.documents?.length > 0 ? (
                          <a href={p.documents[0]} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
                            <FileText className="h-4 w-4 text-primary hover:text-primary/70" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground/40 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={p.status} />
                          {canEdit && !isCancelledStatus(p.status) && (
                            <Button type="button" variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setCancelPolicy(p); }} className="h-7 px-2.5 text-xs text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive" title="Registrar cancelamento">
                              <Ban className="h-3.5 w-3.5" /> Cancelar
                            </Button>
                          )}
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

      <PolicyFormDialog open={open} onOpenChange={setOpen} policy={editing} onSave={handleSave} userRole={userRole} />
      <ImportPoliciesDialog open={importOpen} onOpenChange={setImportOpen} onImported={load} />
      {cancelPolicy && (
        <MovementDialog open onOpenChange={(v) => { if (!v) setCancelPolicy(null); }} policy={cancelPolicy} user={user} type="cancelamento_solicitado" onSaved={load} />
      )}
    </div>
  );
}