import { Link, useLocation } from "react-router-dom";
import { useState } from "react";
import {
  LayoutDashboard, Users, FileText, Calculator, Building2, Target,
  GraduationCap, BarChart3, DollarSign, ChevronLeft, ChevronRight,
  Wrench, RefreshCw, ClipboardList, Briefcase,
  Shield, Zap, CheckSquare, Folder, UserCog, Network } from "lucide-react";
import { cn } from "@/lib/utils";

const navGroups = [
{
  label: "Principal",
  items: [
  { path: "/", icon: LayoutDashboard, label: "Dashboard", roles: ["master", "admin_revenda", "vendedor", "backoffice", "preposto"] }]
},
{
  label: "Comercial",
  items: [
  { path: "/crm", icon: ClipboardList, label: "CRM / Pipeline", roles: ["master", "admin_revenda", "vendedor"] },
  { path: "/tasks", icon: CheckSquare, label: "Gestão de Tarefas", roles: ["master", "admin_revenda", "vendedor", "backoffice"] },
  { path: "/quotes", icon: Calculator, label: "Cotações", roles: ["master", "admin_revenda", "vendedor", "backoffice", "preposto"] },
  { path: "/policies", icon: FileText, label: "Apólices", roles: ["master", "admin_revenda", "vendedor", "backoffice"] },
  { path: "/renewals", icon: RefreshCw, label: "Renovações", roles: ["master", "admin_revenda", "vendedor", "backoffice"] },
  { path: "/documents", icon: Folder, label: "Documentos", roles: ["master", "admin_revenda", "vendedor", "backoffice"] }]
},
{
  label: "Gestão",
  items: [
  { path: "/goals", icon: Target, label: "Metas", roles: ["master", "admin_revenda"] },
  { path: "/resellers", icon: Building2, label: "Revendas", roles: ["master"] },
  { path: "/vinculacoes", icon: Network, label: "Gestão de Vinculações", roles: ["master"] },
  { path: "/users", icon: UserCog, label: "Usuários", roles: ["master", "admin_revenda"] },
  { path: "/salespeople", icon: Users, label: "Vendedores", roles: ["master", "admin_revenda"] },
  { path: "/clients", icon: Briefcase, label: "Clientes", roles: ["master", "admin_revenda"] },
  { path: "/insurance-lines", icon: ClipboardList, label: "Ramos de Seguro", roles: ["master", "admin_revenda"] },
  { path: "/insurers", icon: Shield, label: "Seguradoras", roles: ["master", "admin_revenda"] }]
},
{
  label: "Financeiro",
  items: [
  { path: "/closings", icon: DollarSign, label: "Fechamentos", roles: ["master", "backoffice"] },
  { path: "/commissions", icon: DollarSign, label: "Comissões", roles: ["master"] },
  { path: "/reports", icon: BarChart3, label: "Relatórios", roles: ["master"] },
  { path: "/gestao-apolices", icon: Shield, label: "Gestão de Apólices", roles: ["master", "backoffice"] }]
},
{
  label: "Aprendizado",
  items: [
  { path: "/trainings", icon: GraduationCap, label: "Treinamentos", roles: ["master", "admin_revenda"] }]
},
{
  label: "Ferramentas",
  items: [
  { path: "/tools", icon: Wrench, label: "Ferramentas", roles: ["master", "admin_revenda", "vendedor", "backoffice"] },
  { path: "/ai-commercial", icon: Zap, label: "IA Comercial", roles: ["master", "admin_revenda", "vendedor", "backoffice"] }]
},
{
  label: "Área do Cliente",
  items: [
  { path: "/client-portal", icon: Shield, label: "Portal do Cliente", roles: ["master", "admin_revenda", "cliente"] }]
}];

export default function Sidebar({ userRole }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const filteredGroups = navGroups.map((g) => ({
    ...g,
    items: g.items.filter((i) => i.roles.includes(userRole))
  })).filter((g) => g.items.length > 0);

  return (
    <aside className={cn(
      "flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-200 shrink-0 h-screen sticky top-0",
      collapsed ? "w-14" : "w-56"
    )}>
      {/* Logo */}
      <div className={cn(
        "flex items-center gap-2.5 border-b border-sidebar-border h-14 px-4",
        collapsed && "justify-center px-0"
      )}>
        <img
          src="https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/3492cec74_logo_wallerius_fundo_preto-removebg-preview.png"
          alt="Wallerius App"
          className="h-7 w-7 rounded-lg shrink-0 object-contain"
        />
        {!collapsed && (
          <div>
            <p className="text-[13px] font-heading font-semibold text-foreground leading-tight">Wallerius App</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {filteredGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest px-2 mb-1.5">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-all",
                      active
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      collapsed && "justify-center px-0 py-2.5"
                    )}
                  >
                    <Icon className={cn("shrink-0 h-4 w-4", active && "text-primary")} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Collapse toggle */}
      <div className="p-2 border-t border-sidebar-border">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "flex items-center gap-2 w-full px-2.5 py-2 rounded-lg text-xs text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors",
            collapsed && "justify-center"
          )}>
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span>Recolher</span></>}
        </button>
      </div>
    </aside>
  );
}