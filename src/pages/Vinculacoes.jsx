import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import {
  Plus, Building2, Edit, Trash2, Network, UserCircle, Users as UsersIcon,
  ShieldCheck, Settings2, Crown, UserPlus, UserCheck, Link2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import GrupoFormDialog from "@/components/vinculacoes/GrupoFormDialog";
import ResellerFormDialog from "@/components/vinculacoes/ResellerFormDialog";
import UserPermissionsDialog from "@/components/vinculacoes/UserPermissionsDialog";
import InviteUserDialog from "@/components/vinculacoes/InviteUserDialog";
import PrepostoFormDialog from "@/components/vinculacoes/PrepostoFormDialog";
import PrepostoLinkDialog from "@/components/vinculacoes/PrepostoLinkDialog";
import NicknameEditDialog from "@/components/vinculacoes/NicknameEditDialog";
import ArvoreVinculos from "@/components/vinculacoes/ArvoreVinculos";
import StatusBadge from "@/components/shared/StatusBadge";

const TIPO_LABEL = { industria: "Indústria", parceiro_comercial: "Parceiro Comercial", interno: "Interno" };
const ROLE_LABEL = {
  master: "Gestor Master", gestor_grupo: "Gestor de Grupo", admin_revenda: "Revenda (Dono)", revenda: "Revenda",
  vendedor: "Vendedor", backoffice: "Backoffice", preposto: "Preposto",
  admin: "Admin", user: "Usuário", cliente: "Cliente"
};

export default function Vinculacoes() {
  const { requestDeleteConfirmation } = useDeleteGuard();
  const { userRole, user: currentUser } = useOutletContext();
  const [loading, setLoading] = useState(true);
  const [grupos, setGrupos] = useState([]);
  const [resellers, setResellers] = useState([]);
  const [users, setUsers] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [efetivados, setEfetivados] = useState([]);
  const [searchUsers, setSearchUsers] = useState("");
  const [searchRevs, setSearchRevs] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [grupoDialog, setGrupoDialog] = useState(false);
  const [editingGrupo, setEditingGrupo] = useState(null);
  const [revendaDialog, setRevendaDialog] = useState(false);
  const [editingRevenda, setEditingRevenda] = useState(null);
  const [userDialog, setUserDialog] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [inviteDialog, setInviteDialog] = useState(false);
  const [prepostos, setPrepostos] = useState([]);
  const [prepostoDialog, setPrepostoDialog] = useState(false);
  const [editingPreposto, setEditingPreposto] = useState(null);
  const [linkDialog, setLinkDialog] = useState(false);
  const [linkingPreposto, setLinkingPreposto] = useState(null);
  const [vendedoresList, setVendedoresList] = useState([]);
  const [nickDialog, setNickDialog] = useState(false);
  const [nickUser, setNickUser] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [g, r, p, q, preps, vends] = await Promise.all([
        base44.entities.Grupo.list("-created_date", 200),
        base44.entities.Reseller.list("-created_date", 200),
        base44.entities.Policy.list("-created_date", 500),
        base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500),
        base44.entities.Preposto.list("-created_date", 500).catch(() => []),
        base44.functions.invoke("listUsersByRole", { role: "vendedor" }).then((res) => res.data?.users || []).catch(() => []),
      ]);
      let um = [];
      try {
        um = await base44.entities.User.list("-created_date", 200);
      } catch (e) {
        setError("Não foi possível listar usuários: " + (e.message || String(e)));
      }
      setGrupos(g || []);
      setResellers(r || []);
      setUsers(um);
      setPolicies(p || []);
      setEfetivados(q || []);
      setPrepostos(preps || []);
      setVendedoresList(vends);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (userRole === "master") load(); }, [userRole]);

  if (userRole !== "master") {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center gap-3 p-8">
        <UserCircle className="h-10 w-10 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Acesso restrito ao Gestor Master.</p>
      </div>
    );
  }

  const flash = (msg) => { setSuccess(msg); setTimeout(() => setSuccess(""), 3500); };

  const saveGrupo = async (form) => {
    if (editingGrupo) await base44.entities.Grupo.update(editingGrupo.id, form);
    else await base44.entities.Grupo.create(form);
    setEditingGrupo(null);
    setGrupoDialog(false);
    await load();
  };

  const deleteGrupo = async (id) => {
    requestDeleteConfirmation(async () => {
      try { await base44.entities.Grupo.delete(id); flash("Grupo excluído."); }
      catch (e) { setError(e.message || String(e)); }
      await load();
    }, "Excluir este grupo? Revendas vinculadas ficam sem grupo associado; nenhum registro de apólice é alterado.");
  };

  const saveRevenda = async (form) => {
    if (editingRevenda) await base44.entities.Reseller.update(editingRevenda.id, form);
    else await base44.entities.Reseller.create(form);
    setEditingRevenda(null);
    setRevendaDialog(false);
    await load();
  };

  const deleteRevenda = async (id) => {
    requestDeleteConfirmation(async () => {
      try { await base44.entities.Reseller.delete(id); flash("Revenda excluída."); }
      catch (e) { setError(e.message || String(e)); }
      await load();
    }, "Excluir esta revenda? Histórico de apólices permanece inalterado.");
  };

  const setResellerGrupo = async (resellerId, grupoId) => {
    try { await base44.entities.Reseller.update(resellerId, { grupo_id: grupoId || null }); await load(); }
    catch (e) { setError("Erro ao vincular revenda: " + (e.message || String(e))); }
  };

  const setVendedorRevenda = async (userId, revendaId) => {
    const revenda = resellers.find((r) => r.id === revendaId);
    const grupoId = revenda?.grupo_id || null;
    try {
      await base44.entities.User.update(userId, { reseller_id: revendaId || null, grupo_id: grupoId });
      await load();
    } catch (e) {
      setError("Não foi possível atualizar o usuário: " + (e.message || String(e)));
    }
  };

  const saveUserPermissions = async (payload) => {
    if (!editingUser) return;
    try {
      await base44.entities.User.update(editingUser.id, payload);
      setUserDialog(false);
      setEditingUser(null);
      await load();
      flash("Permissões atualizadas.");
    } catch (e) {
      setError("Não foi possível salvar permissões: " + (e.message || String(e)));
    }
  };

  const savePreposto = async (form) => {
    try {
      if (editingPreposto) {
        await base44.entities.Preposto.update(editingPreposto.id, form);
        flash("Preposto atualizado.");
      } else {
        await base44.entities.Preposto.create(form);
        flash("Preposto criado.");
      }
      setEditingPreposto(null);
      setPrepostoDialog(false);
      await load();
    } catch (e) {
      setError("Não foi possível salvar o preposto: " + (e.message || String(e)));
    }
  };

  const deletePreposto = async (id) => {
    requestDeleteConfirmation(async () => {
      try { await base44.entities.Preposto.delete(id); flash("Preposto excluído."); }
      catch (e) { setError(e.message || String(e)); }
      await load();
    }, "Excluir este preposto? Registros de produção já vinculados não são alterados.");
  };

  const saveNickname = async (user, payload) => {
    try {
      await base44.entities.User.update(user.id, payload);
      setNickDialog(false);
      setNickUser(null);
      await load();
      flash(payload.nickname ? "Nome de exibição atualizado." : "Apelido removido.");
    } catch (e) {
      setError("Não foi possível salvar o nome de exibição: " + (e.message || String(e)));
    }
  };

  const linkPreposto = async (payload) => {
    if (!linkingPreposto) return;
    try {
      await base44.entities.Preposto.update(linkingPreposto.id, payload);
      setLinkDialog(false);
      setLinkingPreposto(null);
      await load();
      flash(payload.linked_user_id ? "Preposto vinculado ao cadastro." : "Vínculo removido.");
    } catch (e) {
      setError("Não foi possível vincular: " + (e.message || String(e)));
    }
  };

  const resellerById = Object.fromEntries(resellers.map((r) => [r.id, r]));
  const grupoById = Object.fromEntries(grupos.map((g) => [g.id, g]));

  const filteredUsers = users.filter((u) => {
    if (!searchUsers) return true;
    const s = searchUsers.toLowerCase();
    return (u.nickname || u.display_name || u.full_name || u.email || "").toLowerCase().includes(s)
      || (ROLE_LABEL[u.role] || u.role || "").toLowerCase().includes(s);
  });
  const filteredRevs = resellers.filter((r) => {
    if (!searchRevs) return true;
    const s = searchRevs.toLowerCase();
    return (r.name || "").toLowerCase().includes(s) || (r.cnpj || "").toLowerCase().includes(s);
  });

  const permSummary = (u) => {
    const perms = u.permissions;
    if (!perms || Object.keys(perms).length === 0) {
      return <span className="text-muted-foreground italic">padrões do perfil</span>;
    }
    const n = Object.keys(perms).filter((k) => (perms[k] || []).length > 0).length;
    if (n === 0) return <span className="text-destructive">nenhuma</span>;
    return <span className="text-secondary font-medium">{n} módulo(s)</span>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" /> Gestão de Acessos
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Hierarquia Grupo → Revenda → Usuário, com permissões granular por módulo. Vínculos alterados aqui não reescrevem o histórico de apólices já emitidas.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setInviteDialog(true)}>
            <UserPlus className="h-4 w-4 mr-2" /> Novo Usuário
          </Button>
          <Button variant="outline" onClick={() => { setEditingRevenda(null); setRevendaDialog(true); }}>
            <Building2 className="h-4 w-4 mr-2" /> Nova Revenda
          </Button>
          <Button variant="outline" onClick={() => { setEditingGrupo(null); setGrupoDialog(true); }}>
            <Plus className="h-4 w-4 mr-2" /> Novo Grupo
          </Button>
        </div>
      </div>

      {error && (
        <div className="text-xs bg-destructive/10 text-destructive border border-destructive/20 rounded-md px-3 py-2">
          {error}
        </div>
      )}
      {success && (
        <div className="text-xs bg-secondary/10 text-secondary border border-secondary/20 rounded-md px-3 py-2">
          {success}
        </div>
      )}

      {/* Seção: Usuários e Permissões */}
      <section className="space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
            <UsersIcon className="h-4 w-4 text-primary" /> Usuários e Permissões ({users.length})
          </h2>
          <Input placeholder="Buscar por nome, e-mail ou perfil..." value={searchUsers} onChange={(e) => setSearchUsers(e.target.value)} className="h-8 text-xs w-72 bg-muted/50" />
        </div>
        {loading ? (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="max-h-[460px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted text-[10px] uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
                  <tr>
                    <th className="text-left py-2.5 px-3 min-w-[210px]">Usuário</th>
                    <th className="text-left py-2.5 px-3 whitespace-nowrap">Perfil</th>
                    <th className="text-left py-2.5 px-3 min-w-[150px]">Revenda atual</th>
                    <th className="text-left py-2.5 px-3 min-w-[180px]">Transferir para</th>
                    <th className="text-left py-2.5 px-3 whitespace-nowrap">Permissões</th>
                    <th className="text-right py-2.5 px-3 whitespace-nowrap">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const displayName = u.nickname || u.display_name || u.full_name || u.email;
                    return (
                      <tr key={u.id} className="border-t border-border/40 hover:bg-muted/20">
                        <td className="py-2.5 px-3 font-medium">
                          <div className="flex items-center gap-2 min-w-0">
                            {u.role === "master" ? (
                              <Crown className="h-4 w-4 text-chart-3 shrink-0" />
                            ) : (
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary uppercase">
                                {(displayName || "?").charAt(0)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="truncate max-w-[210px] leading-tight">{displayName}</div>
                              <div className="text-[11px] text-muted-foreground truncate max-w-[210px]">{u.email}</div>
                            </div>
                            {u.role !== "master" && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6 shrink-0"
                                title="Editar nome de exibição"
                                onClick={() => { setNickUser(u); setNickDialog(true); }}
                              >
                                <Edit className="h-3 w-3 text-muted-foreground" />
                              </Button>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-xs whitespace-nowrap">{ROLE_LABEL[u.role] || u.role}</td>
                        <td className="py-2.5 px-3 text-xs">
                          {u.reseller_id ? (
                            <span className="truncate block max-w-[150px]">{resellerById[u.reseller_id]?.name || "—"}</span>
                          ) : (
                            <span className="text-chart-3 whitespace-nowrap">sem revenda</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {u.role === "master" ? (
                            <span className="text-[10px] text-muted-foreground italic">—</span>
                          ) : (
                            <Select value={u.reseller_id || "__none"} onValueChange={(v) => setVendedorRevenda(u.id, v === "__none" ? null : v)}>
                              <SelectTrigger className="h-7 text-xs w-full max-w-[180px]">
                                <SelectValue placeholder="Sem revenda" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__none">— Sem revenda —</SelectItem>
                                {resellers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                          {u.role === "master" ? <span className="text-chart-3 font-medium">acesso total</span> : permSummary(u)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {u.role === "master" ? (
                            <span className="text-[10px] text-muted-foreground italic">Master</span>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setEditingUser(u); setUserDialog(true); }}
                              className="h-7"
                            >
                              <Settings2 className="h-3.5 w-3.5 mr-1" /> Permissões
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Seção: Prepostos (direcionamento de produção) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-primary" /> Prepostos ({prepostos.length})
          </h2>
          <Button size="sm" variant="outline" onClick={() => { setEditingPreposto(null); setPrepostoDialog(true); }}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Novo Preposto
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Cadastre vendedores prepostos com nome, e-mail e estado. Quando o preposto criar uma conta na plataforma, vincule-o para atribuir a produção.
        </p>
        {prepostos.length === 0 ? (
          <div className="bg-card border border-border rounded-lg p-6 text-center text-xs text-muted-foreground">
            Nenhum preposto cadastrado. Clique em "Novo Preposto" para criar.
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="max-h-[320px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted text-[10px] uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
                  <tr>
                    <th className="text-left py-2.5 px-3 min-w-[200px]">Vendedor</th>
                    <th className="text-left py-2.5 px-3 whitespace-nowrap">Estado</th>
                    <th className="text-left py-2.5 px-3 whitespace-nowrap">Cadastro</th>
                    <th className="text-left py-2.5 px-3 whitespace-nowrap">Status</th>
                    <th className="text-right py-2.5 px-3 whitespace-nowrap">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {prepostos.map((pr) => (
                    <tr key={pr.id} className="border-t border-border/40 hover:bg-muted/20">
                      <td className="py-2.5 px-3 font-medium">
                        <div className="truncate max-w-[200px]">{pr.nome}</div>
                        {pr.email && <div className="text-[11px] text-muted-foreground truncate max-w-[200px]">{pr.email}</div>}
                      </td>
                      <td className="py-2.5 px-3 text-xs whitespace-nowrap">{pr.estado || "—"}</td>
                      <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                        {pr.linked_user_email ? (
                          <span className="text-secondary font-medium">✓ {pr.linked_user_email}</span>
                        ) : (
                          <span className="text-chart-3">sem cadastro</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3"><StatusBadge status={pr.status} /></td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            title="Vincular cadastro"
                            onClick={() => { setLinkingPreposto(pr); setLinkDialog(true); }}
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => { setEditingPreposto(pr); setPrepostoDialog(true); }}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => deletePreposto(pr.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Seção: Revendas */}
      <section className="space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
            <Building2 className="h-4 w-4 text-secondary" /> Revendas ({resellers.length})
          </h2>
          <Input placeholder="Buscar revenda..." value={searchRevs} onChange={(e) => setSearchRevs(e.target.value)} className="h-8 text-xs w-56 bg-muted/50" />
        </div>
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="max-h-[320px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted text-[10px] uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
                <tr>
                  <th className="text-left py-2.5 px-3 min-w-[240px]">Revenda</th>
                  <th className="text-left py-2.5 px-3 whitespace-nowrap">CNPJ</th>
                  <th className="text-left py-2.5 px-3 whitespace-nowrap">Responsável</th>
                  <th className="text-left py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="text-left py-2.5 px-3 min-w-[180px]">Grupo</th>
                  <th className="text-right py-2.5 px-3 whitespace-nowrap">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredRevs.map((r) => {
                  const vendedores = users.filter((u) => u.reseller_id === r.id && u.role === "vendedor" && u.status !== "inactive");
                  return (
                    <tr key={r.id} className="border-t border-border/40 hover:bg-muted/20">
                      <td className="py-2.5 px-3 font-medium">
                        <div className="truncate max-w-[260px]">{r.name}</div>
                        <div className="text-[11px] text-muted-foreground">{vendedores.length} vendedor(es)</div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-muted-foreground whitespace-nowrap">{r.cnpj || "—"}</td>
                      <td className="py-2.5 px-3 text-xs text-muted-foreground whitespace-nowrap">{r.contact_name || r.email || "—"}</td>
                      <td className="py-2.5 px-3"><StatusBadge status={r.status} /></td>
                      <td className="py-2.5 px-3">
                        <Select value={r.grupo_id || "__none"} onValueChange={(v) => setResellerGrupo(r.id, v === "__none" ? null : v)}>
                          <SelectTrigger className="h-7 text-xs w-full max-w-[180px]">
                            <SelectValue placeholder="Sem grupo" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none">— Sem grupo —</SelectItem>
                            {grupos.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingRevenda(r); setRevendaDialog(true); }}>
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => deleteRevenda(r.id)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Seção: Grupos */}
      <section className="space-y-2">
        <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
          <Network className="h-4 w-4 text-primary" /> Grupos / Parceiros ({grupos.length})
        </h2>
        {grupos.length === 0 ? (
          <div className="bg-card border border-border rounded-lg p-6 text-center text-xs text-muted-foreground">
            Nenhum grupo cadastrado. Clique em “Novo Grupo” para começar.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {grupos.map((g) => {
              const revs = resellers.filter((r) => r.grupo_id === g.id);
              return (
                <div key={g.id} className="bg-card border border-border rounded-lg p-4 group">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-heading font-semibold text-sm">{g.name}</p>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{TIPO_LABEL[g.tipo]}</p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100">⋯</Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => { setEditingGrupo(g); setGrupoDialog(true); }}>
                          <Edit className="h-3.5 w-3.5 mr-2" />Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => deleteGrupo(g.id)} className="text-destructive">
                          <Trash2 className="h-3.5 w-3.5 mr-2" />Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="mt-2"><StatusBadge status={g.status} /></div>
                  <div className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{revs.length}</span> revenda(s) vinculada(s)
                  </div>
                  {g.observacoes && <p className="mt-2 text-xs text-muted-foreground italic">“{g.observacoes}”</p>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Árvore de Vinculações */}
      <section className="space-y-2">
        <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
          <Network className="h-4 w-4 text-primary" /> Árvore de Vinculações
        </h2>
        <ArvoreVinculos grupos={grupos} resellers={resellers} users={users} policies={policies} efetivados={efetivados} />
      </section>

      <GrupoFormDialog open={grupoDialog} onOpenChange={setGrupoDialog} grupo={editingGrupo} onSave={saveGrupo} />
      <ResellerFormDialog
        open={revendaDialog}
        onOpenChange={setRevendaDialog}
        reseller={editingRevenda}
        grupos={grupos}
        onSave={saveRevenda}
      />
      <UserPermissionsDialog
        open={userDialog}
        onOpenChange={(v) => { setUserDialog(v); if (!v) setEditingUser(null); }}
        user={editingUser}
        resellers={resellers}
        grupos={grupos}
        onSave={saveUserPermissions}
      />
      <InviteUserDialog
        open={inviteDialog}
        onOpenChange={setInviteDialog}
        currentUser={currentUser}
        onInvited={load}
      />
      <PrepostoFormDialog
        open={prepostoDialog}
        onOpenChange={(v) => { setPrepostoDialog(v); if (!v) setEditingPreposto(null); }}
        preposto={editingPreposto}
        onSave={savePreposto}
      />
      <PrepostoLinkDialog
        open={linkDialog}
        onOpenChange={(v) => { setLinkDialog(v); if (!v) setLinkingPreposto(null); }}
        preposto={linkingPreposto}
        users={users}
        onLink={linkPreposto}
      />
      <NicknameEditDialog
        open={nickDialog}
        onOpenChange={(v) => { setNickDialog(v); if (!v) setNickUser(null); }}
        user={nickUser}
        onSave={saveNickname}
      />
    </div>
  );
}