import { useState, useEffect } from "react";
import { Plus, Search, Building2, MapPin, Users, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";
import StatusBadge from "../components/shared/StatusBadge";
import ResellerFormDialog from "../components/resellers/ResellerFormDialog";

export default function Resellers() {
  const [resellers, setResellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Reseller.list("-created_date", 100);
    setResellers(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (form) => {
    if (editing) {
      await base44.entities.Reseller.update(editing.id, form);
    } else {
      await base44.entities.Reseller.create(form);
    }
    load();
    setEditing(null);
  };

  const filtered = resellers.filter((r) =>
    !search || r.name?.toLowerCase().includes(search.toLowerCase()) ||
    r.city?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Revendas / Parceiros" subtitle={`${filtered.length} revendas cadastradas`}>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" />
          Nova Revenda
        </Button>
      </PageHeader>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar revenda..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((r) => (
            <div
              key={r.id}
              onClick={() => { setEditing(r); setDialogOpen(true); }}
              className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all cursor-pointer group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{r.name}</h3>
                    <p className="text-[11px] text-muted-foreground font-mono">{r.cnpj}</p>
                  </div>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="space-y-2 mt-4">
                {(r.city || r.state) && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    {r.city}{r.state ? ` / ${r.state}` : ""}
                  </div>
                )}
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="h-3 w-3" />
                  {r.contact_name || "Sem responsável definido"}
                </div>
                {r.monthly_target && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <TrendingUp className="h-3 w-3" />
                    Meta: R$ {Number(r.monthly_target).toLocaleString("pt-BR")}
                  </div>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-12 text-center">
              <p className="text-sm text-muted-foreground">Nenhuma revenda encontrada</p>
            </div>
          )}
        </div>
      )}

      <ResellerFormDialog open={dialogOpen} onOpenChange={setDialogOpen} reseller={editing} onSave={handleSave} />
    </div>
  );
}