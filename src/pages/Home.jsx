import { Navigate, useOutletContext } from "react-router-dom";
import Dashboard from "./Dashboard";

// Rota "/" inteligente:
// - Operadores (backoffice) vão direto para o Vendas Kanban, seu fluxo padrão.
// - Todos os demais papéis seguem para o Dashboard normalmente.
export default function Home() {
  const { userRole } = useOutletContext();
  if (userRole === "backoffice") {
    return <Navigate to="/vendas-kanban" replace />;
  }
  return <Dashboard />;
}