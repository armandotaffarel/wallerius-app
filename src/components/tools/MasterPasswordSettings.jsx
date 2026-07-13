import { useState } from "react";
import { KeyRound, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";

export default function MasterPasswordSettings() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess(false);
    if (password.length < 4) { setError("A senha deve ter ao menos 4 caracteres."); return; }
    if (password !== confirmPassword) { setError("As senhas não coincidem."); return; }
    setSaving(true);
    const res = await base44.functions.invoke("setMasterPassword", { password });
    setSaving(false);
    if (res.data?.error) { setError(res.data.error); return; }
    setSuccess(true);
    setPassword("");
    setConfirmPassword("");
    setTimeout(() => setSuccess(false), 3000);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-6 max-w-md">
      <div className="flex items-center gap-2 mb-1">
        <KeyRound className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Senha do Master</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Esta senha é exigida de qualquer usuário para confirmar a exclusão de informações no sistema.
      </p>
      <form onSubmit={handleSave} className="space-y-3">
        <div>
          <Label className="text-xs">Nova senha</Label>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="bg-muted/50" placeholder="Mínimo 4 caracteres" />
        </div>
        <div>
          <Label className="text-xs">Confirmar senha</Label>
          <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="bg-muted/50" />
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
        {success && <p className="text-xs text-secondary flex items-center gap-1"><Check className="h-3.5 w-3.5" />Senha atualizada com sucesso.</p>}
        <Button type="submit" disabled={saving || !password || !confirmPassword} className="bg-primary text-primary-foreground">
          {saving ? "Salvando..." : "Salvar Senha"}
        </Button>
      </form>
    </div>
  );
}