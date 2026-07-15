import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, ShieldAlert } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function MasterPasswordDialog({ open, onOpenChange, onConfirm, message }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const close = (v) => {
    if (!v) { setPassword(""); setError(""); setChecking(false); }
    onOpenChange(v);
  };

  const handleConfirm = async () => {
    if (!password) { setError("Informe a senha do Master."); return; }
    setChecking(true);
    setError("");
    const res = await base44.functions.invoke("verifyMasterPassword", { password });
    if (!res.data?.isSet) {
      setChecking(false);
      setError("A senha do Master ainda não foi configurada. Peça a um Master para defini-la em Ferramentas.");
      return;
    }
    if (res.data?.locked) {
      setChecking(false);
      const mins = Math.ceil((res.data.retry_after_seconds || 0) / 60) || 15;
      setError(`Muitas tentativas incorretas. Tente novamente em ${mins} minuto(s).`);
      return;
    }
    if (!res.data?.valid) {
      setChecking(false);
      setError("Senha incorreta.");
      return;
    }
    await onConfirm();
    setChecking(false);
    close(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-4 w-4" /> Confirmar Exclusão
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">{message}</p>
        <div className="space-y-1.5">
          <Label className="text-xs">Senha do Master</Label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleConfirm()}
            placeholder="Digite a senha do Master"
            className="bg-muted/50"
            autoFocus
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>Cancelar</Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={checking}>
            {checking && <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />}
            Confirmar Exclusão
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}