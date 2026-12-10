import { Navigate, useLocation } from "react-router-dom";

// Endereço antigo em inglês: manda para o endereço em português mantendo
// filtros e âncoras (links de e-mails e notificações continuam funcionando).
export default function LegacyRedirect({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}