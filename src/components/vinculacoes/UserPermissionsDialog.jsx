import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ENTITY_PERMS, OP_LABEL, roleDefaults } from "@/lib/permissions";

const ROLES = [
  { value: "master", label: "Gestor Master" },
  { value: "gestor_grupo", label: "Gestor de Grupo" },
  { value: "admin_revenda", label: "Revenda" },
  { value: "vendedor", label: "Vendedor" },
  { value: "backoffice", label: "Backoffice / Operador" },
  { value: "preposto", label: "Preposto" },
  { value: "cliente", label: "Cliente (Portal)" }
];

const ALL_OPS = ["read", "create", "update", "delete"];

export default function UserPermissionsDialog({ open, onOpenChange, user, resellers, grupos, onSave }) {
  const [form, setForm] = useState({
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
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Perfil (role)</Label>
              <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v }))}>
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
              <div className="grid grid-cols-[1fr_repeat(4,auto)] gap-2 px-3 py-2 bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border">
                <span>Módulo</span>
                {ALL_OPS.map((op) => <span key={op} className="text-center">{OP_LABEL[op]}</span>)}
              </div>
              <div className="max-h-[40vh] overflow-y-auto">
                {ENTITY_PERMS.map((e) => {
                  const ops = form.permissions[e.key] || [];
                  return (
                    <div key={e.key} className="grid grid-cols-[1fr_repeat(4,auto)] gap-2 px-3 py-2 items-center border-b border-border/40 last:border-0">
                      <span className="text-sm font-medium text-foreground">{e.label}</span>
                      {ALL_OPS.map((op) => (
                        <input
                          key={op}
                          type="checkbox"
                          disabled={!e.ops.includes(op)}
                          checked={ops.includes(op)}
                          onChange={() => toggle(e.key, op)}
                          className="h-4 w-4 rounded border-input accent-primary justify-self-center cursor-pointer disabled:opacity-30"
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              “Visualizar” é marcado automaticamente quando Criar ou Editar estão ativos.
            </p>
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