import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";
import StatusBadge from "../components/shared/StatusBadge";
import PolicyFormDialog from "../components/policies/PolicyFormDialog";

export default function Policies() {
  const { user } = useOutletContext();
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Policy.list("-created_date", 100);
    setPolicies(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (form) => {
    if (editing) {
      await base44.entities.Policy.update(editing.id, form);
    } else {
      await base44.entities.Policy.create({ ...form, salesperson_email: user?.email });
    }
    load();
    setEditing(null);
  };

  const filtered = policies.filter((p) =>
    !search || p.policy_number?.toLowerCase().includes(search.toLowerCase()) ||
    p.client_name?.toLowerCase().includes(search.toLowerCase()) ||
    p.insurer?.toLowerCase().includes(search.toLowerCase())
  );

  const formatCurrency = (v) => v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "-";

  return (
    <div className="space-y-6">
      <PageHeader title="Apólices" subtitle={`${filtered.length} apólices registradas`}>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" />
          Nova Apólice
        </Button>
      </PageHeader>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar apólice, cliente, seguradora..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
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
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Apólice</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Cliente</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden md:table-cell">Seguradora</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden lg:table-cell">Ramo</th>
                  <th className="text-right text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Prêmio</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden lg:table-cell">Vigência</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors cursor-pointer" onClick={() => { setEditing(p); setDialogOpen(true); }}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary/60" />
                        <span className="text-sm font-medium font-mono text-foreground">{p.policy_number}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground">{p.client_name || "-"}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground hidden md:table-cell">{p.insurer}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground hidden lg:table-cell">{p.insurance_line}</td>
                    <td className="px-4 py-3 text-sm text-foreground font-medium text-right">{formatCurrency(p.premium)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">
                      {p.start_date || "-"} → {p.end_date || "-"}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-sm text-muted-foreground">Nenhuma apólice encontrada</p>
            </div>
          )}
        </div>
      )}

      <PolicyFormDialog open={dialogOpen} onOpenChange={setDialogOpen} policy={editing} onSave={handleSave} />
    </div>
  );
}