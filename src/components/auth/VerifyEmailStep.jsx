import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import AuthNotice from "@/components/auth/AuthNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export default function VerifyEmailStep({ email, password }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      await base44.auth.verifyOtp({ email, otpCode: code.trim() });
      await base44.auth.loginViaEmailPassword(email, password);
      window.location.href = "/";
    } catch {
      setError("Código inválido ou expirado. Confira o código enviado para o seu e-mail.");
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setInfo("");
    try {
      await base44.auth.resendOtp(email);
      setInfo("Enviamos um novo código para o seu e-mail.");
    } catch {
      setError("Não foi possível reenviar o código agora. Tente novamente.");
    }
  };

  return (
    <form onSubmit={handleVerify} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Enviamos um código de 6 dígitos para <span className="font-medium text-foreground">{email}</span>.
      </p>

      {error && <AuthNotice>{error}</AuthNotice>}
      {info && <AuthNotice tone="success">{info}</AuthNotice>}

      <div className="space-y-1.5">
        <Label htmlFor="code">Código de verificação</Label>
        <Input
          id="code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          className="text-center font-heading text-lg tracking-[0.4em]"
          disabled={loading}
          required
        />
      </div>

      <Button type="submit" className="w-full" disabled={loading || code.length < 6}>
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Verificando...
          </>
        ) : (
          "Confirmar e entrar"
        )}
      </Button>

      <button
        type="button"
        onClick={handleResend}
        className="w-full text-center text-xs font-medium text-primary hover:underline"
      >
        Reenviar código
      </button>
    </form>
  );
}