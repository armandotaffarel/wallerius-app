import { useState, useEffect } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { Plus, Search, FileText, Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import PolicyFormDialog from "../components/policies/PolicyFormDialog";
import ImportPoliciesDialog from "../components/policies/ImportPoliciesDialog";
import StatusBadge from "../components/shared/StatusBadge";
import { exportToCsv } from "@/lib/exportCsv";
import { logChange } from "@/lib/auditLog";

// Auto-creates or updates a Renewal when a policy is saved
async function upsertRenewal(policy, salespersonEmail) {
  if (!policy.end_date || !policy.id) return;

  const daysToExpiry = Math.ceil((new Date(policy.end_date) - new Date()) / (1000 * 60 * 60 * 24));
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
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const canSeeValues = userRole === "master";

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Policy.list("-created_date", 200);
    setPolicies(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (form) => {
    let savedPolicy;
    if (editing) {
      await base44.entities.Policy.update(editing.id, form);
      savedPolicy = { ...editing, ...form };
      await logChange({ user, entityType: "policy", entityId: editing.id, recordLabel: form.policy_number, action: "update", oldData: editing, newData: form });
    } else {
      savedPolicy = await base44.entities.Policy.create({ ...form, salesperson_email: user?.email });
      await logChange({ user, entityType: "policy", entityId: savedPolicy.id, recordLabel: savedPolicy.policy_number, action: "create", newData: form });
    }
    // Auto-create/update renewal if end_date is set and policy is active
    if (savedPolicy?.end_date && form.status === "active") {
      await upsertRenewal(savedPolicy, user?.email);
    }
    load();
    setEditing(null);
  };

  const filtered = policies.filter(p =>
    !search ||
    p.policy_number?.toLowerCase().includes(search.toLowerCase()) ||
    p.client_name?.toLowerCase().includes(search.toLowerCase())
  );

  const fmt = v => v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-";

  const daysToExpiry = (end_date) => {
    if (!end_date) return null;
    return Math.ceil((new Date(end_date) - new Date()) / (1000 * 60 * 60 * 24));
  };

  const handleExport = () => {
    const rows = filtered.map(p => ({
      "Nº Apólice": p.policy_number || "",
      "Cliente": p.client_name || "",
      "Seguradora": p.insurer || "",
      "Ramo": p.insurance_line || "",
      "Prêmio": p.premium || 0,
      "Início Vigência": p.start_date || "",
      "Fim Vigência": p.end_date || "",
      "Status": p.status || "",
      "Taxa Comissão (%)": p.commission_rate || 0,
      "Valor Comissão": p.commission_value || 0,
      "Vendedor": p.salesperson_email || "",
    }));
    exportToCsv(`apolices_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Apólices</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} apólices na carteira</p>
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

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por nº apólice ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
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
                  {["Nº Apólice", "Cliente", "Seguradora", "Ramo", ...(canSeeValues ? ["Prêmio"] : []), "Vencimento", "PDF", "Status"].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => {
                  const days = daysToExpiry(p.end_date);
                  const urgent = days !== null && days <= 30 && days >= 0;
                  return (
                    <tr key={p.id} className="border-b border-border/50 hover:bg-muted/20 cursor-pointer" onClick={() => { setEditing(p); setOpen(true); }}>
                      <td className="px-4 py-3 font-mono text-xs text-foreground">{p.policy_number}</td>
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{p.client_name || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{p.insurer}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{p.insurance_line}</td>
                      {canSeeValues && <td className="px-4 py-3 text-sm font-semibold text-foreground">{fmt(p.premium)}</td>}
                      <td className="px-4 py-3 text-xs">
                        <span className={urgent ? "text-destructive font-bold" : "text-muted-foreground"}>
                          {p.end_date ? new Date(p.end_date).toLocaleDateString("pt-BR") : "-"}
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
                      <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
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
    </div>
  );
}