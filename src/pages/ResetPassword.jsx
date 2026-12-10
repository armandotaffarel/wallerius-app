import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import AuthShell from "@/components/auth/AuthShell";
import AuthNotice from "@/components/auth/AuthNotice";
import PasswordField from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

const getResetToken = () => {
  const params = new URLSearchParams(window.location.search);
  return params.get("reset_token") || params.get("token") || "";
};

export default function ResetPassword() {
  const [token] = useState(getResetToken);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não conferem.");
      return;
    }

    setLoading(true);
    try {
      await base44.auth.resetPassword({ resetToken: token, newPassword: password });
      setDone(true);
    } catch {
      setError("Link inválido ou expirado. Solicite um novo link de redefinição.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Redefinir senha"
      subtitle="Crie uma nova senha para acessar sua conta."
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          Voltar para o login
        </Link>
      }
    >
      {!token ? (
        <div className="space-y-4">
          <AuthNotice>Link inválido ou expirado. Solicite um novo link de redefinição.</AuthNotice>
          <Button asChild className="w-full">
            <Link to="/forgot-password">Solicitar novo link</Link>
          </Button>
        </div>
      ) : done ? (
        <div className="space-y-4">
          <AuthNotice tone="success">Senha redefinida com sucesso. Você já pode entrar com a nova senha.</AuthNotice>
          <Button asChild className="w-full">
            <Link to="/login">Ir para o login</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <AuthNotice>{error}</AuthNotice>}

          <div className="space-y-1.5">
            <Label htmlFor="password">Nova senha</Label>
            <PasswordField
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirmar nova senha</Label>
            <PasswordField
              id="confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              disabled={loading}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
              </>
            ) : (
              "Salvar nova senha"
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}