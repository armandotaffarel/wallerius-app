import { useState, useEffect } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { Plus, Search, Briefcase, Phone, Mail, MapPin, Edit, Trash2, MoreVertical, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import ClientFormDialog from "../components/clients/ClientFormDialog";
import StatusBadge from "../components/shared/StatusBadge";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import { logChange } from "@/lib/auditLog";
import { exportToCsv } from "@/lib/exportCsv";

export default function Clients() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [searchParams] = useSearchParams();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Client.list("-created_date", 200);
    setClients(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  // Subscrição realtime: quando qualquer cliente é criado/atualizado/removido por
  // outro usuário, recarrega a lista — todos os usuários ficam sincronizados.
  useEffect(() => {
    const unsub = base44.entities.Client.subscribe((ev) => { if (ev && ev.type) load(); });
    return () => unsub && typeof unsub === "function" && unsub();
  }, []);

  const handleSave = async (form) => {
    try {
      if (editing) {
        await base44.entities.Client.update(editing.id, form);
        await logChange({ user, entityType: "client", entityId: editing.id, recordLabel: form.name, action: "update", oldData: editing, newData: form });
      } else {
        const created = await base44.entities.Client.create({ ...form, salesperson_email: user?.email, reseller_id: user?.reseller_id || "" });
        await logChange({ user, entityType: "client", entityId: created.id, recordLabel: created.name, action: "create", newData: form });
      }
      load();
      setEditing(null);
    } catch (err) {
      console.error("Erro ao salvar cliente:", err);
      toast({ title: "Erro ao salvar", description: `Não foi possível salvar o cliente. ${err?.message || ""} Tente novamente.`, variant: "destructive" });
    }
  };

  const handleDelete = async (id) => {
    requestDeleteConfirmation(async () => {
      try {
        await base44.entities.Client.delete(id);
        load();
      } catch (err) {
        console.error("Erro ao excluir cliente:", err);
        toast({ title: "Erro ao excluir", description: `Não foi possível excluir o cliente. ${err?.message || ""} Tente novamente.`, variant: "destructive" });
      }
    });
  };

  const filtered = clients.filter(c => !search || c.name?.toLowerCase().includes(search.toLowerCase()) || c.cpf_cnpj?.includes(search));

  const handleExport = () => {
    const rows = filtered.map(c => ({
      "Nome/Razão Social": c.name || "",
      "Tipo": c.type || "",
      "CPF/CNPJ": c.cpf_cnpj || "",
      "E-mail": c.email || "",
      "Telefone": c.phone || "",
      "Cidade": c.city || "",
      "Estado": c.state || "",
      "Status": c.lead_status || "",
      "Vendedor": c.salesperson_email || "",
    }));
    exportToCsv(`clientes_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  const leadColors = { lead: "bg-chart-3/10 text-chart-3", prospect: "bg-primary/10 text-primary", negotiation: "bg-chart-4/10 text-chart-4", client: "bg-secondary/10 text-secondary", lost: "bg-destructive/10 text-destructive" };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Clientes</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} clientes cadastrados</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Exportar
          </Button>
          <Button onClick={() => { setEditing(null); setOpen(true); }} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Novo Cliente
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por nome ou CPF/CNPJ..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <Briefcase className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">Nenhum cliente cadastrado ainda</p>
          <Button onClick={() => setOpen(true)} className="bg-primary text-primary-foreground">Cadastrar primeiro cliente</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(c => (
            <div key={c.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all group">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
                    <span className="text-sm font-bold text-primary">{c.name?.charAt(0)?.toUpperCase()}</span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground">{c.cpf_cnpj}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${leadColors[c.lead_status] || "bg-muted text-muted-foreground"}`}>
                    {c.lead_status || "lead"}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100">
                        <MoreVertical className="h-3.5 w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => { setEditing(c); setOpen(true); }}><Edit className="h-3.5 w-3.5 mr-2" />Editar</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDelete(c.id)} className="text-destructive"><Trash2 className="h-3.5 w-3.5 mr-2" />Excluir</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
              <div className="space-y-1.5">
                {c.phone && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Phone className="h-3 w-3" />{c.phone}</div>}
                {c.email && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Mail className="h-3 w-3" />{c.email}</div>}
                {(c.city || c.state) && <div className="flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{[c.city, c.state].filter(Boolean).join(", ")}</div>}
              </div>
            </div>
          ))}
        </div>
      )}

      <ClientFormDialog open={open} onOpenChange={setOpen} client={editing} onSave={handleSave} />
    </div>
  );
}