import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";

const ROLES = [
  { value: "gestor_grupo", label: "Gestor de Grupo" },
  { value: "admin_revenda", label: "Revenda" },
  { value: "vendedor", label: "Vendedor" },
  { value: "backoffice", label: "Backoffice / Operador" },
];

// Criação de usuários na plataforma se dá por convite via e-mail.
// A opção "Gestor Master" só aparece para a conta do Mateus, conforme política da corretora.
export default function InviteUserDialog({ open, onOpenChange, currentUser, onInvited }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("vendedor");
  const [nickname, setNickname] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setEmail("");
      setRole("vendedor");
      setNickname("");
      setError("");
    }
  }, [open]);

  const canMaster = (currentUser?.full_name || "").toLowerCase().includes("mateus");
  const roles = canMaster ? [{ value: "master", label: "Gestor Master" }, ...ROLES] : ROLES;

  const submit = async () => {
    setError("");
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setError("Informe um e-mail válido.");
      return;
    }
    setSubmitting(true);
    try {
      // A plataforma só aceita "user" ou "admin" no invite; o role customizado
      // (vendedor, backoffice, etc.) é gravado no User entity após o convite.
      const platformRole = role === "master" ? "admin" : "user";
      await base44.users.inviteUser(email.trim(), platformRole);
      // Localiza o usuário recém-criado e aplica o role customizado + apelido.
      try {
        const list = await base44.entities.User.list("-created_date", 200);
        const created = (list || []).find((u) => (u.email || "").toLowerCase() === email.trim().toLowerCase());
        if (created) {
          const updates = { role };
          if (nickname.trim()) updates.nickname = nickname.trim();
          await base44.entities.User.update(created.id, updates);
        }
      } catch (_) {
        /* silencioso: role/apelido podem ser ajustados depois via Permissões */
      }
      onInvited?.();
      onOpenChange(false);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Novo usuário</DialogTitle>
          <DialogDescription>
            Convide um usuário por e-mail. Ele receberá um convite para acessar o Wallerius App com o perfil selecionado. Vínculo de revenda e permissões granulares podem ser ajustados logo após na listagem.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="iu-email">E-mail</Label>
            <Input
              id="iu-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.com"
              onKeyDown={(e) => { if (e.key === "Enter" && !submitting) submit(); }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="iu-role">Perfil</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="iu-role"><SelectValue /></SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="iu-nick">Apelido (opcional)</Label>
            <Input
              id="iu-nick"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Como o nome aparecerá no CRM"
            />
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancelar</Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? "Enviando convite..." : "Enviar convite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}