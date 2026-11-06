import { Navigate, useOutletContext } from "react-router-dom";
import HomeOverview from "./HomeOverview";

// A tela inicial depende do perfil: revendas caem direto na Visão Geral Revenda
// (números da própria revenda) e os demais perfis veem a visão geral do app.
export default function HomeRoute() {
  const { user } = useOutletContext();
  const role = user?.role;
  if (role === "revenda" || role === "admin_revenda") return <Navigate to="/revenda" replace />;
  return <HomeOverview />;
}