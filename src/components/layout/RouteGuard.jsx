import { Navigate, Outlet, useLocation, useOutletContext } from "react-router-dom";
import { canUser } from "@/lib/permissions";

// Regras por rota (espelham o menu lateral). Rotas fora da lista e "/" ficam abertas;
// "master" nas roles = somente Master.
const RULES = [
  { path: "/dashboard", roles: ["master"] },
  { path: "/crm", permKey: "crm" },
  { path: "/quotes", permKey: "quotes" },
  { path: "/quote-process", permKey: "quotes" },
  { path: "/renovacoes-empresariais", permKey: "renovations_empresariais", roles: ["master"] },
  { path: "/policies", permKey: "policies" },
  { path: "/renewals", permKey: "renewals" },
  { path: "/documents", permKey: "documents" },
  { path: "/central-vendedores", permKey: "sales_central" },
  { path: "/goals", permKey: "goals" },
  { path: "/performance-junior", permKey: "performance_junior" },
  { path: "/vinculacoes", permKey: "vinculacoes" },
  { path: "/clients", permKey: "clients" },
  { path: "/clientes", permKey: "clients" },
  { path: "/insurance-lines", permKey: "insurance_lines" },
  { path: "/insurers", permKey: "insurers" },
  { path: "/system-validator", permKey: "tools", roles: ["backoffice", "master"] },
  { path: "/closings", permKey: "closings", roles: ["master"] },
  { path: "/commissions", permKey: "commissions", roles: ["master"] },
  { path: "/reports", permKey: "reports", roles: ["master"] },
  { path: "/gestao-apolices", permKey: "gestao_apolices", roles: ["master"] },
  { path: "/cancelamentos", permKey: "cancellations", roles: ["master", "backoffice"] },
  { path: "/trainings", permKey: "trainings" },
  { path: "/tools", permKey: "tools" },
  { path: "/rural", permKey: "rural" },
  { path: "/users", roles: ["master"] },
  { path: "/resellers", roles: ["master"] },
  { path: "/salespeople", roles: ["master"] },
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