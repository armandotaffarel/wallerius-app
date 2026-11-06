import { Navigate, useOutletContext } from "react-router-dom";

// Libera a rota apenas para o perfil Master; os demais voltam à Visão Geral.
export default function MasterOnlyRoute({ children }) {
  const { user, userRole } = useOutletContext();
  const role = userRole || user?.role;
  if (role !== "master") return <Navigate to="/" replace />;
  return children;
}