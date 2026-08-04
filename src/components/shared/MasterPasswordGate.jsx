import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";

// Gate genérico de confirmacao por senha do Master. Só masters conseguem
// verificar (verifyMasterPassword retorna 403 para outros cargos), o que
// torna a senha do Master o controle exclusivo para criar/promover masters.
export default function MasterPasswordGate({ open, onOpenChange, onConfirmed, title = "Confirmar com senha do Master", description = "Esta ação exige a senha do Master.", confirmLabel = "Confirmar" }) {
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
    try {
      const res = await base44.functions.invoke("verifyMasterPassword", { password });
      if (!res.data?.isSet) { setChecking(false); setError("A senha do Master ainda não foi configurada. Peça a um Master para defini-la em Ferramentas."); return; }
      if (res.data?.locked) {
        const mins = Math.ceil((res.data.retry_after_seconds || 0) / 60) || 15;
        setChecking(false);
        setError(`Muitas tentativas incorretas. Tente novamente em ${mins} minuto(s).`);
        return;
      }
      if (!res.data?.valid) { setChecking(false); setError("Senha incorreta."); return; }
      await onConfirmed();
      setChecking(false);
      close(false);
    } catch (e) {
      setChecking(false);
      setError(e.message || "Falha ao verificar a senha.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-primary">
            <ShieldCheck className="h-4 w-4" /> {title}
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">{description}</p>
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
          <Button onClick={handleConfirm} disabled={checking}>
            {checking && <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}