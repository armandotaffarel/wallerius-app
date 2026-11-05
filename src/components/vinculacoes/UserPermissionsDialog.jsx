import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ENTITY_PERMS, OP_LABEL, roleDefaults } from "@/lib/permissions";
import PermissionToggle from "./PermissionToggle";

const ROLES = [
  { value: "master", label: "Gestor Master" },
  { value: "gestor_grupo", label: "Gestor de Grupo" },
  { value: "admin_revenda", label: "Revenda (Dono)" },
  { value: "revenda", label: "Revenda" },
  { value: "vendedor", label: "Vendedor" },
  { value: "backoffice", label: "Backoffice / Operador" },
];

const ALL_OPS = ["read", "create", "update", "delete"];

export default function UserPermissionsDialog({ open, onOpenChange, user, resellers, grupos, onSave }) {
  const [form, setForm] = useState({
    nickname: "",
    role: "vendedor",
    reseller_id: "",
    grupo_id_override: "",
    permissions: {}
  });

  useEffect(() => {
    if (open) {
      const role = user?.role || "vendedor";
      const existing = user?.permissions;
      const basePerms =
        existing && Object.keys(existing).length > 0
          ? JSON.parse(JSON.stringify(existing))
          : JSON.parse(JSON.stringify(roleDefaults(role)));
      setForm({
        nickname: user?.nickname || "",
        role,
        reseller_id: user?.reseller_id || "",
        grupo_id_override: user?.grupo_id || "",
        permissions: basePerms
      });
    }
  }, [open, user]);

  const toggle = (entityKey, op) => {
    setForm((f) => {
      const cur = new Set(f.permissions[entityKey] || []);
      if (cur.has(op)) cur.delete(op);
      else cur.add(op);
      // Visualizar é implícito ao ativar criar/editar/excluir
      if (op !== "read" && cur.size > 0) cur.add("read");
      return { ...f, permissions: { ...f.permissions, [entityKey]: [...cur] } };
    });
  };

  const resetDefaults = () => {
    setForm((f) => ({
      ...f,
      permissions: JSON.parse(JSON.stringify(roleDefaults(f.role)))
    }));
  };

  const handleSave = () => {
    const reseller = resellers.find((r) => r.id === form.reseller_id);
    const grupoFromReseller = reseller?.grupo_id || null;
    const grupo_id =
      form.role === "gestor_grupo"
        ? (form.grupo_id_override || null)
        : grupoFromReseller;
    onSave({
      nickname: form.nickname.trim(),
      role: form.role,
      reseller_id: form.reseller_id || null,
      grupo_id,
      permissions: form.permissions
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            Permissões — {user?.nickname || user?.display_name || user?.full_name || user?.email || "Novo usuário"}
          </DialogTitle>
          <DialogDescription>
            Marque as operações por módulo. Master acessa tudo; para os demais perfis, as marcações substituem os padrões do perfil (quando preenchidas).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 max-h-[72vh] overflow-y-auto">
          <div className="space-y-1.5">
            <Label>Nome de exibição (apelido)</Label>
            <Input
              value={form.nickname}
              onChange={(e) => setForm((f) => ({ ...f, nickname: e.target.value }))}
              placeholder="Ex.: Prime Corretora de Seguros"
              className="bg-muted/50"
            />
            <p className="text-[11px] text-muted-foreground">
              Nome mensurável exibido no ranking, CRM, tarefas e relatórios. Quando vazio, o sistema usa o nome da conta ou o e-mail.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Perfil (role)</Label>
              <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v, permissions: JSON.parse(JSON.stringify(roleDefaults(v))) }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Revenda vinculada</Label>
              <Select
                value={form.reseller_id || "__none"}
                onValueChange={(v) => setForm((f) => ({ ...f, reseller_id: v === "__none" ? "" : v }))}
              >
                <SelectTrigger><SelectValue placeholder="Sem revenda" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">— Sem revenda —</SelectItem>
                  {resellers?.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Grupo (gestor_grupo)</Label>
              <Select
                value={form.grupo_id_override || "__none"}
                onValueChange={(v) => setForm((f) => ({ ...f, grupo_id_override: v === "__none" ? "" : v }))}
                disabled={form.role !== "gestor_grupo"}
              >
                <SelectTrigger><SelectValue placeholder="Automático" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">— Automático —</SelectItem>
                  {grupos?.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="bg-muted/30 border border-border rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Permissões por módulo
              </p>
              <Button variant="ghost" size="sm" onClick={resetDefaults} className="h-7 text-xs">
                Restaurar padrões do perfil
              </Button>
            </div>
            <div className="overflow-hidden rounded-md border border-border bg-card">
              <div className="grid grid-cols-[1fr_repeat(4,88px)] gap-2 px-3 py-2 bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border">
                <span>Módulo</span>
                {ALL_OPS.map((op) => <span key={op} className="text-center">{OP_LABEL[op]}</span>)}
              </div>
              <div className="max-h-[40vh] overflow-y-auto">
                {ENTITY_PERMS.map((e) => {
                  const ops = form.permissions[e.key] || [];
                  const applicableCount = e.ops.length;
                  const allowedCount = e.ops.filter((o) => ops.includes(o)).length;
                  return (
                    <div
                      key={e.key}
                      className="grid grid-cols-[1fr_repeat(4,88px)] gap-2 px-3 py-2 items-center border-b border-border/40 last:border-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium text-foreground truncate">{e.label}</span>
                        <span className="text-[10px] text-muted-foreground shrink-0">({allowedCount}/{applicableCount})</span>
                      </div>
                      {ALL_OPS.map((op) => (
                        <PermissionToggle
                          key={op}
                          applicable={e.ops.includes(op)}
                          allowed={ops.includes(op)}
                          onChange={() => toggle(e.key, op)}
                          ariaLabel={`${e.label}: ${OP_LABEL[op]}`}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-col gap-1 mt-2">
              <p className="text-[11px] text-muted-foreground">
                “Visualizar” é marcado automaticamente quando Criar ou Editar estão ativos.
              </p>
              <p className="text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1 mr-3">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-200 border border-emerald-300" /> Permitido
                </span>
                <span className="inline-flex items-center gap-1 mr-3">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-rose-100 border border-rose-200" /> Negado
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-muted/40 border border-border" /> Não aplicável
                </span>
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave}>Salvar permissões</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}