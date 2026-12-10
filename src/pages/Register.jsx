import React, { useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "@/components/auth/AuthShell";
import RegisterForm from "@/components/auth/RegisterForm";
import VerifyEmailStep from "@/components/auth/VerifyEmailStep";

export default function Register() {
  const [pending, setPending] = useState(null);

  const handleRegistered = (email, password) => {
    setPending({ email, password });
  };

  return (
    <AuthShell
      title={pending ? "Confirme seu e-mail" : "Criar conta"}
      subtitle={
        pending
          ? "Falta apenas validar o código enviado para a sua caixa de entrada."
          : "Cadastre-se para acessar o Wallerius App."
      }
      footer={
        <>
          Já tem conta?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      {pending ? (
        <VerifyEmailStep email={pending.email} password={pending.password} />
      ) : (
        <RegisterForm onRegistered={handleRegistered} />
      )}
    </AuthShell>
  );
}