import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Search, UserCog, Plus, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { base44 } from "@/api/base44Client";

const CARGO_OPTIONS = [
  { value: "vendedor", label: "Vendedor" },
  { value: "revenda", label: "Revenda" },
  { value: "admin_revenda", label: "Revenda (Dono)" },
  { value: "backoffice", label: "Operador" },
  { value: "master", label: "Master (Gestor)" },
  { value: "preposto", label: "Preposto" },
  { value: "gestor_grupo", label: "Gestor de Grupo" },
  { value: "cliente", label: "Cliente" },
  { value: "user", label: "Usuário (padrão)" },
  { value: "admin", label: "Admin (plataforma)" },
];

const NEEDS_RESELLER_ROLES = ["vendedor", "revenda", "admin_revenda"];

const roleLabel = (role) => ({ master: "Master", admin_revenda: "Revenda (Dono)", revenda: "Revenda", vendedor: "Vendedor", backoffice: "Operador", preposto: "Preposto", gestor_grupo: "Gestor de Grupo", cliente: "Cliente", user: "Usuário", admin: "Admin" }[role] || role);
const roleColor = (role) => ({ master: "text-chart-3 bg-chart-3/10", admin_revenda: "text-primary bg-primary/10", revenda: "text-primary bg-primary/10", vendedor: "text-secondary bg-secondary/10", backoffice: "text-muted-foreground bg-muted", preposto: "text-chart-4 bg-chart-4/10", gestor_grupo: "text-chart-4 bg-chart-4/10", cliente: "text-muted-foreground bg-muted", user: "text-muted-foreground bg-muted", admin: "text-chart-3 bg-chart-3/10" }[role] || "text-muted-foreground bg-muted");

import MasterPasswordGate from "@/components/shared/MasterPasswordGate";
import { inviteAndSetRole } from "@/lib/userInvite";

// Criar e promover usuários ao cargo master exige a senha do Master. Como a
// verificação (verifyMasterPassword) só funciona para masters, a senha torna-
// se o controle exclusivo — qualquer master pode selecionar o cargo, mas
// precisa conhecê-la para confirmar. O convite é sempre enviado como "user"
// da plataforma (nunca "admin"), evitando o erro "Only admins can invite users
// with non-default roles"; o cargo master é aplicado depois, no registro do
// usuário, mediante confirmação da senha.
export default function Users() {
  const { userRole } = useOutletContext();
  const [users, setUsers] = useState([]);
  const [resellers, setResellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [editingNameId, setEditingNameId] = useState(null);
  const [editingNicknameId, setEditingNicknameId] = useState(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("vendedor");
  const [inviting, setInviting] = useState(false);

  // Gate de senha do Master: { type: 'invite' | 'promote', userId?, payload? }
  const [masterGate, setMasterGate] = useState(null);

  const load = async () => {
    setLoading(true);
    const [u, r] = await Promise.all([
      base44.entities.User.list("-created_date", 200),
      base44.entities.Reseller.list("name"),
    ]);
    setUsers(u);
    setResellers(r);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  // Executa o convite de fato: sempre como "user" da plataforma, e depois aplica
  // o cargo escolhido no registro do usuário recém-criado.
  const runInvite = async (assignRole) => {
    setInviting(true);
    try {
      const result = await inviteAndSetRole(inviteEmail, assignRole, inviteName, "");
      if (!result.ok) {
        alert(result.error);
      }
      setInviteName("");
      setInviteEmail("");
      setInviteRole("vendedor");
      setInviteOpen(false);
      load();
    } catch (error) {
      alert("Erro ao enviar convite: " + error.message);
    } finally {
      setInviting(false);
    }
  };

  const handleInvite = (e) => {
    e.preventDefault();
    // O cargo master exige a senha do Master antes de ser atribuído.
    if (inviteRole === "master") {
      setMasterGate({
        type: "invite",
        title: "Confirmar criação de Gestor Master",
        description: "Para criar um usuário com cargo Master (Gestor), informe a senha do Master.",
        confirmLabel: "Criar Gestor Master",
        onConfirm: () => runInvite("master"),
      });
      return;
    }
    runInvite(inviteRole);
  };

  const changeRole = (userId, newRole) => {
    // Promover ao cargo master exige a senha do Master.
    if (newRole === "master") {
      setMasterGate({
        type: "promote",
        title: "Confirmar promoção a Master",
        description: "Para elevar este usuário ao cargo Master (Gestor), informe a senha do Master.",
        confirmLabel: "Promover a Master",
        onConfirm: () => updateUserField(userId, "role", "master"),
      });
      return;
    }
    updateUserField(userId, "role", newRole);
  };

  const updateUserField = async (userId, field, value) => {
    setSavingId(userId);
    await base44.entities.User.update(userId, { [field]: value });
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, [field]: value } : u)));
    setSavingId(null);
  };

  const resellerName = (id) => resellers.find((r) => r.id === id)?.name || "";

  const displayName = (u) => u.display_name || u.full_name || "-";

  const filtered = users.filter((u) => !search || displayName(u).toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Usuários</h1>
          <p className="text-sm text-muted-foreground mt-1">Crie usuários, defina o cargo e direcione a produção de cada vendedor para uma revenda</p>
        </div>
        {(userRole === "master" || userRole === "admin_revenda") && (
          <Button onClick={() => setInviteOpen(true)} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Novo Usuário
          </Button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por nome ou e-mail..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <UserCog className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhum usuário cadastrado</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Usuário", "Apelido", "Cargo", "Revenda (Produção)", "Meta Mensal (R$)", ""].map((h) => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-primary">{displayName(u).charAt(0)?.toUpperCase() || "U"}</span>
                        </div>
                        <div>
                          {editingNameId === u.id ? (
                            <Input
                              autoFocus
                              defaultValue={u.display_name || u.full_name || ""}
                              className="h-7 text-xs bg-muted/50 w-40"
                              placeholder="Nome do vendedor"
                              onBlur={(e) => { updateUserField(u.id, "display_name", e.target.value); setEditingNameId(null); }}
                              onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }}
                            />
                          ) : (
                            <p
                              className="text-sm font-semibold text-foreground cursor-pointer hover:underline"
                              title="Clique para editar o nome"
                              onClick={() => setEditingNameId(u.id)}
                            >
                              {displayName(u)}
                            </p>
                          )}
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" />{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {editingNicknameId === u.id ? (
                        <Input
                          autoFocus
                          defaultValue={u.nickname || ""}
                          className="h-7 text-xs bg-muted/50 w-36"
                          placeholder="Apelido"
                          onBlur={(e) => { updateUserField(u.id, "nickname", e.target.value); setEditingNicknameId(null); }}
                          onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }}
                        />
                      ) : (
                        <p
                          className="text-xs text-foreground cursor-pointer hover:underline"
                          title="Clique para editar o apelido"
                          onClick={() => setEditingNicknameId(u.id)}
                        >
                          {u.nickname || <span className="text-muted-foreground">Definir apelido</span>}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {userRole === "master" ? (
                        <Select value={u.role} onValueChange={(v) => changeRole(u.id, v)} disabled={savingId === u.id}>
                        <SelectTrigger className="bg-muted/50 h-8 w-40 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CARGO_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                        </SelectContent>
                        </Select>
                      ) : (
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${roleColor(u.role)}`}>{roleLabel(u.role)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {NEEDS_RESELLER_ROLES.includes(u.role) ? (
                        <Select value={u.reseller_id || ""} onValueChange={(v) => updateUserField(u.id, "reseller_id", v)} disabled={savingId === u.id}>
                          <SelectTrigger className="bg-muted/50 h-8 w-52 text-xs"><SelectValue placeholder="Selecionar revenda..." /></SelectTrigger>
                          <SelectContent>
                            {resellers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {u.role === "vendedor" ? (
                        userRole === "master" ? (
                          <CurrencyInput
                            value={u.monthly_sales_target}
                            onChange={(v) => updateUserField(u.id, "monthly_sales_target", v)}
                            className="h-8 text-xs bg-muted/50 w-36"
                            placeholder="R$ 0,00"
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">{u.monthly_sales_target ? `R$ ${u.monthly_sales_target.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-"}</span>
                        )
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {resellerName(u.reseller_id) && (
                        <span className="text-[11px] text-muted-foreground">{resellerName(u.reseller_id)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader><DialogTitle className="font-heading">Novo Usuário</DialogTitle></DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <p className="text-xs text-muted-foreground">O usuário receberá um e-mail para acessar a plataforma. A senha é definida por ele no primeiro acesso. Depois de aceito o convite, defina a revenda na lista abaixo.</p>
            <div>
              <Label className="text-xs">Nome *</Label>
              <Input required value={inviteName} onChange={(e) => setInviteName(e.target.value)} className="bg-muted/50" placeholder="Nome do vendedor" />
            </div>
            <div>
              <Label className="text-xs">E-mail de Login *</Label>
              <Input required type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="bg-muted/50" placeholder="usuario@revenda.com.br" />
            </div>
            <div>
              <Label className="text-xs">Cargo *</Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CARGO_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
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

      <MasterPasswordGate
        open={!!masterGate}
        onOpenChange={(v) => { if (!v) setMasterGate(null); }}
        onConfirmed={async () => { if (masterGate?.onConfirm) await masterGate.onConfirm(); }}
        title={masterGate?.title}
        description={masterGate?.description}
        confirmLabel={masterGate?.confirmLabel}
      />
    </div>
  );
}