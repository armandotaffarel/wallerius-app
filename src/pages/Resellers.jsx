import { useState, useEffect } from "react";
import { Plus, Search, Building2, Phone, Mail, MapPin, Edit, Trash2, MoreVertical, TrendingUp, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import ResellerFormDialog from "../components/resellers/ResellerFormDialog";
import StatusBadge from "../components/shared/StatusBadge";
import { exportToCsv } from "@/lib/exportCsv";

export default function Resellers() {
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [resellers, setResellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Reseller.list("-created_date", 50);
    setResellers(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (form) => {
    if (editing) await base44.entities.Reseller.update(editing.id, form);
    else await base44.entities.Reseller.create(form);
    load();
    setEditing(null);
  };

  const handleDelete = async (id) => {
    requestDeleteConfirmation(async () => { await base44.entities.Reseller.delete(id); load(); });
  };

  const filtered = resellers.filter(r => !search || r.name?.toLowerCase().includes(search.toLowerCase()) || r.city?.toLowerCase().includes(search.toLowerCase()));

  const handleExport = () => {
    const rows = filtered.map(r => ({
      "Nome": r.name || "",
      "CNPJ": r.cnpj || "",
      "Responsável": r.contact_name || "",
      "E-mail": r.email || "",
      "Telefone": r.phone || "",
      "Cidade": r.city || "",
      "Estado": r.state || "",
      "Status": r.status || "",
      "Meta Mensal": r.monthly_target || 0,
      "% Comissão": r.commission_rate || 0,
    }));
    exportToCsv(`revendas_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Revendas Parceiras</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} revendas ativas</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Exportar
          </Button>
          <Button onClick={() => { setEditing(null); setOpen(true); }} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova Revenda
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar revenda ou cidade..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <Building2 className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhuma revenda cadastrada ainda</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-4">
          {filtered.map(r => (
            <div key={r.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all group">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Building2 className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-base font-heading font-bold text-foreground">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.cnpj}</p>
                    <StatusBadge status={r.status} />
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => { setEditing(r); setOpen(true); }}><Edit className="h-3.5 w-3.5 mr-2" />Editar</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleDelete(r.id)} className="text-destructive"><Trash2 className="h-3.5 w-3.5 mr-2" />Excluir</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="space-y-1.5 mb-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{r.city}, {r.state} — Resp: {r.contact_name}</div>
                {r.phone && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Phone className="h-3 w-3" />{r.phone}</div>}
                {r.email && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Mail className="h-3 w-3" />{r.email}</div>}
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-border pt-4">
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Meta Mensal</p>
                  <p className="text-sm font-heading font-bold text-foreground">R$ {(r.monthly_target || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Comissão Revenda</p>
                  <p className="text-sm font-heading font-bold text-secondary">{r.commission_rate || 30}%</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ResellerFormDialog open={open} onOpenChange={setOpen} reseller={editing} onSave={handleSave} />
    </div>
  );
}