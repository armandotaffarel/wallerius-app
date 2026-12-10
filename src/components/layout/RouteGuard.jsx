import { Navigate, Outlet, useLocation, useOutletContext } from "react-router-dom";
import { canUser } from "@/lib/permissions";

// Regras por rota (espelham o menu lateral). Rotas fora da lista e "/" ficam abertas;
// "master" nas roles = somente Master.
const RULES = [
  { path: "/dashboard", roles: ["master"] },
  { path: "/crm", permKey: "crm" },
  { path: "/cotacoes", permKey: "quotes" },
  { path: "/processo-cotacao", permKey: "quotes" },
  { path: "/renovacoes-empresariais", permKey: "renovations_empresariais", roles: ["master"] },
  { path: "/apolices", permKey: "policies" },
  { path: "/renovacoes", permKey: "renewals" },
  { path: "/documentos", permKey: "documents" },
  { path: "/central-vendedores", permKey: "sales_central" },
  { path: "/metas", permKey: "goals" },
  { path: "/performance-vendedores", permKey: "performance_junior" },
  { path: "/vinculacoes", permKey: "vinculacoes" },
  { path: "/clientes", permKey: "clients" },
  { path: "/processos-clientes", permKey: "clients" },
  { path: "/ramos", permKey: "insurance_lines" },
  { path: "/seguradoras", permKey: "insurers" },
  { path: "/validador", permKey: "tools", roles: ["backoffice", "master"] },
  { path: "/fechamentos", permKey: "closings", roles: ["master"] },
  { path: "/comissoes", permKey: "commissions", roles: ["master"] },
  { path: "/relatorios", permKey: "reports", roles: ["master"] },
  { path: "/gestao-apolices", permKey: "gestao_apolices", roles: ["master"] },
  { path: "/cancelamentos", permKey: "cancellations", roles: ["master", "backoffice"] },
  { path: "/treinamentos", permKey: "trainings" },
  { path: "/ferramentas", permKey: "tools" },
  { path: "/rural", permKey: "rural" },
  { path: "/usuarios", roles: ["master"] },
  { path: "/revendas", roles: ["master"] },
  { path: "/vendedores", roles: ["master"] },
];

const matches = (pathname, base) => pathname === base || pathname.startsWith(base + "/");

export default function RouteGuard() {
  const ctx = useOutletContext();
  const { pathname } = useLocation();
  const user = ctx?.user;
  const rule = RULES.find((r) => matches(pathname, r.path));

  if (rule && user) {
    const roleOk = !rule.roles || rule.roles.includes(user.role);
    const permOk = !rule.permKey || canUser(user, rule.permKey, "read");
    if (!roleOk || !permOk) return <Navigate to="/" replace />;
  }
  return <Outlet context={ctx} />;
}