import { Navigate, useOutletContext } from "react-router-dom";
import Dashboard from "./Dashboard";

// Rota "/" inteligente:
// - Operadores (backoffice) vão direto para Cotações (visão Kanban padrão).
// - Todos os demais papéis seguem para o Dashboard normalmente.
export default function Home() {
  const { userRole } = useOutletContext();
  if (userRole === "backoffice") {
    return <Navigate to="/quotes" replace />;
  }
  return <Dashboard />;
}