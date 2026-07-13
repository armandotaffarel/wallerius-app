import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Search, UserCheck, TrendingUp, FileText, Calculator, Plus, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";

const CARGO_OPTIONS = [
  { value: "vendedor", label: "Vendedor" },
  { value: "admin_revenda", label: "Revenda" },
  { value: "backoffice", label: "Operador" },
  { value: "master", label: "Master (Gestor)" },
];

export default function Salespeople() {
  const { userRole } = useOutletContext();
  const [salespeople, setSalespeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("vendedor");
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    const load = async () => {
      const users = await base44.entities.User.list("-created_date", 100);
      setSalespeople(users.filter(u => ["vendedor", "admin_revenda", "backoffice", "master"].includes(u.role)));
      setLoading(false);
    };
    load();
  }, []);

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviting(true);
    await base44.users.inviteUser(inviteEmail, inviteRole);
    setInviteEmail("");
    setInviteRole("vendedor");
    setInviting(false);
    setInviteOpen(false);
  };

  const filtered = salespeople.filter(s => !search || s.full_name?.toLowerCase().includes(search.toLowerCase()) || s.email?.toLowerCase().includes(search.toLowerCase()));

  const roleLabel = (role) => ({ master: "Master", admin_revenda: "Revenda", vendedor: "Vendedor", backoffice: "Operador" }[role] || role);
  const roleColor = (role) => ({ master: "text-chart-3 bg-chart-3/10", admin_revenda: "text-primary bg-primary/10", vendedor: "text-secondary bg-secondary/10", backoffice: "text-muted-foreground bg-muted" }[role] || "text-muted-foreground bg-muted");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Vendedores & Equipe</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} usuários ativos</p>
        </div>
        {(userRole === "master" || userRole === "admin_revenda") && (
          <Button onClick={() => setInviteOpen(true)} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Novo Usuário
          </Button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar vendedor..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <UserCheck className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">Nenhum vendedor cadastrado</p>
          <p className="text-xs text-muted-foreground">Crie usuários pelo botão "Novo Usuário"</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(s => (
            <div key={s.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-base font-bold text-primary">{s.full_name?.charAt(0)?.toUpperCase() || "U"}</span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{s.full_name}</p>
                  <p className="text-[11px] text-muted-foreground">{s.email}</p>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${roleColor(s.role)}`}>{roleLabel(s.role)}</span>
                </div>
              </div>
              {s.phone && <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3"><Mail className="h-3 w-3" />{s.phone}</div>}
              <div className="border-t border-border pt-3 flex justify-between text-center">
                <div><p className="text-xs text-muted-foreground">Status</p><p className="text-sm font-semibold text-secondary">{s.status === "active" ? "Ativo" : "Inativo"}</p></div>
                <div><p className="text-xs text-muted-foreground">Função</p><p className="text-sm font-semibold text-foreground">{roleLabel(s.role)}</p></div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader><DialogTitle className="font-heading">Novo Usuário</DialogTitle></DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <p className="text-xs text-muted-foreground">O usuário receberá um e-mail com o link de acesso à plataforma, já com o cargo definido.</p>
            <div>
              <Label className="text-xs">E-mail *</Label>
              <Input required type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} className="bg-muted/50" placeholder="vendedor@revenda.com.br" />
            </div>
            <div>
              <Label className="text-xs">Cargo *</Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CARGO_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={inviting} className="bg-primary text-primary-foreground">{inviting ? "Enviando..." : "Enviar Convite"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}