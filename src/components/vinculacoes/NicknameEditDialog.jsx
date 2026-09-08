import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserCircle } from "lucide-react";

export default function NicknameEditDialog({ open, onOpenChange, user, onSave }) {
  const [value, setValue] = useState("");

  useEffect(() => {
    setValue(user?.nickname || "");
  }, [user, open]);

  const handleSave = () => {
    onSave(user, { nickname: value.trim() });
  };

  const fallbackName = user?.display_name || user?.full_name || user?.email || "—";

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setValue(""); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCircle className="h-4 w-4 text-primary" /> Nome de exibição
          </DialogTitle>
          <DialogDescription>
            Define o nome mensurável exibido no ranking, CRM, tarefas e relatórios. Quando vazio, o sistema usa o nome da conta ou o e-mail.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <Label>Apelido</Label>
            <Input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Ex.: Prime Corretora de Seguros"
              className="bg-muted/50"
            />
            <p className="text-[11px] text-muted-foreground">
              E-mail: <span className="font-medium text-foreground">{user?.email}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              Nome atual (fallback): <span className="font-medium text-foreground">{fallbackName}</span>
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}