import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import PolicyFormDialog from "../components/policies/PolicyFormDialog";
import StatusBadge from "../components/shared/StatusBadge";

export default function Policies() {
  const { user } = useOutletContext();
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Policy.list("-created_date", 200);
    setPolicies(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (form) => {
    if (editing) await base44.entities.Policy.update(editing.id, form);
    else await base44.entities.Policy.create({ ...form, salesperson_email: user?.email });
    load();
    setEditing(null);
  };

  const filtered = policies.filter(p => !search || p.policy_number?.toLowerCase().includes(search.toLowerCase()) || p.client_name?.toLowerCase().includes(search.toLowerCase()));
  const fmt = v => v ? `R$ ${Number(v).toLocaleString("pt-BR")}` : "-";

  const daysToExpiry = (end_date) => {
    if (!end_date) return null;
    return Math.ceil((new Date(end_date) - new Date()) / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Apólices</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} apólices na carteira</p>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true); }} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" /> Nova Apólice
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por nº apólice ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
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
                  {["Nº Apólice", "Cliente", "Seguradora", "Ramo", "Prêmio", "Vencimento", "Status"].map(h => (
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
                      <td className="px-4 py-3 text-sm font-semibold text-foreground">{fmt(p.premium)}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className={urgent ? "text-destructive font-bold" : "text-muted-foreground"}>
                          {p.end_date ? new Date(p.end_date).toLocaleDateString("pt-BR") : "-"}
                          {urgent && ` (${days}d)`}
                        </span>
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

      <PolicyFormDialog open={open} onOpenChange={setOpen} policy={editing} onSave={handleSave} />
    </div>
  );
}