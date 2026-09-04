import { Navigate, useOutletContext } from "react-router-dom";
import Dashboard from "./Dashboard";

// Rota "/" inteligente:
// - Operadores (backoffice) vão direto para Cotações (visão Kanban padrão).
// - Vendedores vão direto para a Central de Vendedores (não veem o Dashboard).
// - Apenas Master/Admin veem o Dashboard.
export default function Home() {
  const { userRole } = useOutletContext();
  if (userRole === "backoffice") {
    return <Navigate to="/quotes" replace />;
  }
  if (userRole === "vendedor" || userRole === "preposto") {
    return <Navigate to="/central-vendedores" replace />;
  }
  // Demais papéis sem acesso ao dashboard também vão para a Central
  if (userRole !== "master" && userRole !== "admin") {
    return <Navigate to="/central-vendedores" replace />;
  }
  return <Dashboard />;
}