import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { getUserDisplayName } from "@/lib/userDisplay";

// Vincula um preposto (registro sem cadastro) a um usuário da plataforma,
// para que a produção direcionada passe a ser atribuída quando ele criar conta.
export default function PrepostoLinkDialog({ open, onOpenChange, preposto, users, onLink }) {
  const [selectedUserId, setSelectedUserId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setSelectedUserId(preposto?.linked_user_id || "");
  }, [open, preposto]);

  const submit = async () => {
    if (!selectedUserId || selectedUserId === "none") return;
    setSaving(true);
    try {
      const user = users.find((u) => u.id === selectedUserId);
      await onLink({
        linked_user_id: user.id,
        linked_user_email: user.email,
      });
    } finally {
      setSaving(false);
    }
  };

  const unlink = async () => {
    setSaving(true);
    try {
      await onLink({ linked_user_id: "", linked_user_email: "" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Vincular Cadastro na Plataforma</DialogTitle>
          <DialogDescription>
            Selecione o usuário da plataforma correspondente a este preposto. A produção direcionada passará a ser atribuída a ele.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="bg-muted/40 rounded-lg p-2.5 text-xs">
            <p className="font-medium">{preposto?.nome}</p>
            {preposto?.cpf_cnpj && <p className="text-muted-foreground">CPF/CNPJ: {preposto.cpf_cnpj}</p>}
            {preposto?.email && <p className="text-muted-foreground">E-mail: {preposto.email}</p>}
          </div>

          <div>
            <Label className="text-xs">Usuário da Plataforma</Label>
            <Select value={selectedUserId || "none"} onValueChange={setSelectedUserId} disabled={saving}>
              <SelectTrigger className="bg-muted/50 h-9 text-sm mt-1">
                <SelectValue placeholder="Selecionar usuário..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Nenhum —</SelectItem>
                {users
                  .filter((u) => u.role === "vendedor" || u.role === "preposto")
                  .map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {getUserDisplayName(u)} — {u.email}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          {preposto?.linked_user_email && (
            <p className="text-xs text-secondary">
              ✓ Vinculado a: <span className="font-medium">{preposto.linked_user_email}</span>
            </p>
          )}
        </div>

        <DialogFooter className="gap-2">
          {preposto?.linked_user_id && (
            <Button variant="outline" onClick={unlink} disabled={saving} className="text-destructive">
              {saving ? "..." : "Desvincular"}
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Fechar</Button>
          <Button onClick={submit} disabled={saving || !selectedUserId || selectedUserId === "none"}>
            {saving ? "Vinculando..." : "Vincular"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}