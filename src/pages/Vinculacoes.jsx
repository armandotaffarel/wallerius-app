import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Plus, Building2, Edit, Trash2, Network, UserCircle, Users as UsersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import GrupoFormDialog from "@/components/vinculacoes/GrupoFormDialog";
import ArvoreVinculos from "@/components/vinculacoes/ArvoreVinculos";
import StatusBadge from "@/components/shared/StatusBadge";

const TIPO_LABEL = { industria: "Indústria", parceiro_comercial: "Parceiro Comercial", interno: "Interno" };

export default function Vinculacoes() {
  const { userRole } = useOutletContext();
  const [loading, setLoading] = useState(true);
  const [grupos, setGrupos] = useState([]);
  const [resellers, setResellers] = useState([]);
  const [users, setUsers] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [efetivados, setEfetivados] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [grupoDialog, setGrupoDialog] = useState(false);
  const [editingGrupo, setEditingGrupo] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [g, r, p, q] = await Promise.all([
        base44.entities.Grupo.list("-created_date", 200),
        base44.entities.Reseller.list("-created_date", 200),
        base44.entities.Policy.list("-created_date", 500),
        base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500)
      ]);
      let um = [];
      try {
        // User.list() traz role, reseller_id e status — necessários para a hierarquia.
        um = await base44.entities.User.list("-created_date", 200);
      } catch (e) {
        setError("Não foi possível listar usuários: " + (e.message || String(e)));
      }
      setGrupos(g || []);
      setResellers(r || []);
      setUsers(um);
      setPolicies(p || []);
      setEfetivados(q || []);
    } catch (e) {
      setError(e.message || String(e));
    } finally { setLoading(false); }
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

  const saveGrupo = async (form) => {
    if (editingGrupo) await base44.entities.Grupo.update(editingGrupo.id, form);
    else await base44.entities.Grupo.create(form);
    setEditingGrupo(null);
    setGrupoDialog(false);
    await load();
  };

  const deleteGrupo = async (id) => {
    if (!window.confirm("Excluir este grupo? Revendas vinculadas ficam sem grupo associado; nenhum registro de apólice é alterado.")) return;
    try { await base44.entities.Grupo.delete(id); } catch (e) { setError(e.message || String(e)); }
    await load();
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
      setError("Não foi possível atualizar o vendedor: " + (e.message || String(e)) + ". Pode ser necessário um backend function com elevated role para editar outros usuários.");
    }
  };

  const vendedores = users.filter((u) => u.role === "vendedor" && u.status !== "inactive");
  const semRevenda = vendedores.filter((u) => !u.reseller_id);
  const vendedoresFiltrados = vendedores.filter((u) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (u.nickname || u.display_name || u.full_name || u.email || "").toLowerCase().includes(s);
  });
  const resellerById = Object.fromEntries(resellers.map((r) => [r.id, r]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground flex items-center gap-2">
            <Network className="h-5 w-5 text-primary" /> Gestão de Vinculações
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Hierarquia Grupo → Revenda → Vendedor. Vínculos alterados aqui não reescrevem o histórico de apólices já emitidas.
          </p>
        </div>
        <Button onClick={() => { setEditingGrupo(null); setGrupoDialog(true); }}>
          <Plus className="h-4 w-4 mr-2" /> Novo Grupo
        </Button>
      </div>

      {error && (
        <div className="text-xs bg-destructive/10 text-destructive border border-destructive/20 rounded-md px-3 py-2">
          {error}
        </div>
      )}

      {/* Grupos */}
      <section className="space-y-2">
        <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
          <Network className="h-4 w-4 text-primary" /> Grupos / Parceiros
        </h2>
        {loading ? (
          <div className="flex justify-center py-6"><div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
        ) : grupos.length === 0 ? (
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
                        <DropdownMenuItem onClick={() => { setEditingGrupo(g); setGrupoDialog(true); }}><Edit className="h-3.5 w-3.5 mr-2" />Editar</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => deleteGrupo(g.id)} className="text-destructive"><Trash2 className="h-3.5 w-3.5 mr-2" />Excluir</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="mt-2">
                    <StatusBadge status={g.status} />
                  </div>
                  <div className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{revs.length}</span> revenda(s) vincuada(s)
                  </div>
                  {g.observacoes && <p className="mt-2 text-xs text-muted-foreground italic">“{g.observacoes}”</p>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Revendas e o grupo ao qual pertencem */}
      <section className="space-y-2">
        <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
          <Building2 className="h-4 w-4 text-secondary" /> Revendas → Grupo
        </h2>
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="max-h-[300px] overflow-y-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead className="bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="text-left py-2 px-3">Revenda</th>
                  <th className="text-left py-2 px-3">CNPJ</th>
                  <th className="text-left py-2 px-3">Status</th>
                  <th className="text-left py-2 px-3">Grupo vinculado</th>
                </tr>
              </thead>
              <tbody>
                {resellers.map((r) => (
                  <tr key={r.id} className="border-t border-border/40">
                    <td className="py-2 px-3 font-medium">{r.name}</td>
                    <td className="py-2 px-3 text-xs text-muted-foreground">{r.cnpj || "—"}</td>
                    <td className="py-2 px-3"><StatusBadge status={r.status} /></td>
                    <td className="py-2 px-3">
                      <Select value={r.grupo_id || "__none"} onValueChange={(v) => setResellerGrupo(r.id, v === "__none" ? null : v)}>
                        <SelectTrigger className="h-8 text-xs w-56"><SelectValue placeholder="Sem grupo" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none">— Sem grupo —</SelectItem>
                          {grupos.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Árvore */}
      <section className="space-y-2">
        <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
          <Network className="h-4 w-4 text-primary" /> Árvore de Vinculações
        </h2>
        <ArvoreVinculos grupos={grupos} resellers={resellers} users={users} policies={policies} efetivados={efetivados} />
      </section>

      {/* Vendedores pendentes */}
      {semRevenda.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2 text-chart-3">
            <UserCircle className="h-4 w-4" /> Vendedores sem revenda ({semRevenda.length})
          </h2>
          <div className="bg-chart-3/5 border border-chart-3/20 rounded-lg p-3 space-y-2">
            {semRevenda.map((u) => (
              <div key={u.id} className="flex items-center gap-3">
                <UsersIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium flex-1">{u.nickname || u.display_name || u.full_name || u.email}</span>
                <Select value="__none" onValueChange={(v) => setVendedorRevenda(u.id, v === "__none" ? null : v)}>
                  <SelectTrigger className="h-8 text-xs w-64"><SelectValue placeholder="Atribuir a uma revenda" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">— Sem revenda —</SelectItem>
                    {resellers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Todos os vendedores (transferência) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-heading font-semibold text-foreground flex items-center gap-2">
            <UsersIcon className="h-4 w-4 text-primary" /> Vendedores ({vendedores.length})
          </h2>
          <Input placeholder="Buscar vendedor..." value={search} onChange={(e) => setSearch(e.target.value)} className="h-8 text-xs w-56 bg-muted/50" />
        </div>
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="max-h-[360px] overflow-y-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead className="bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="text-left py-2 px-3">Vendedor</th>
                  <th className="text-left py-2 px-3">E-mail</th>
                  <th className="text-left py-2 px-3">Revenda atual</th>
                  <th className="text-left py-2 px-3">Transferir para</th>
                </tr>
              </thead>
              <tbody>
                {vendedoresFiltrados.map((u) => (
                  <tr key={u.id} className="border-t border-border/40">
                    <td className="py-2 px-3 font-medium">{u.nickname || u.display_name || u.full_name || u.email}</td>
                    <td className="py-2 px-3 text-xs text-muted-foreground">{u.email}</td>
                    <td className="py-2 px-3 text-xs">{u.reseller_id ? (resellerById[u.reseller_id]?.name || "—") : <span className="text-chart-3">sem revenda</span>}</td>
                    <td className="py-2 px-3">
                      <Select value={u.reseller_id || "__none"} onValueChange={(v) => setVendedorRevenda(u.id, v === "__none" ? null : v)}>
                        <SelectTrigger className="h-8 text-xs w-56"><SelectValue placeholder="Sem revenda" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none">— Sem revenda —</SelectItem>
                          {resellers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Transferir um vendedor não altera apólices já emitidas — o histórico permanece na revenda antiga.
        </p>
      </section>

      <GrupoFormDialog open={grupoDialog} onOpenChange={setGrupoDialog} grupo={editingGrupo} onSave={saveGrupo} />
    </div>
  );
}