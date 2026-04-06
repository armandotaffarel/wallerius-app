import { Link, useLocation } from "react-router-dom";
import { useState } from "react";
import {
  LayoutDashboard, Users, FileText, Calculator, Building2, Target,
  GraduationCap, BarChart3, DollarSign, ChevronLeft, ChevronRight,
  Layers, Wrench, TrendingUp, RefreshCw, ClipboardList, Briefcase,
  BookOpen, Shield, Zap
} from "lucide-react";
import { cn } from "@/lib/utils";

const navGroups = [
  {
    label: "Principal",
    items: [
      { path: "/", icon: LayoutDashboard, label: "Dashboard", roles: ["master", "admin_revenda", "vendedor", "backoffice"] },
    ]
  },
  {
    label: "Comercial",
    items: [
      { path: "/crm", icon: ClipboardList, label: "CRM / Pipeline", roles: ["master", "admin_revenda", "vendedor"] },
      { path: "/quotes", icon: Calculator, label: "Cotações", roles: ["master", "admin_revenda", "vendedor"] },
      { path: "/policies", icon: FileText, label: "Apólices", roles: ["master", "admin_revenda", "vendedor", "backoffice"] },
      { path: "/renewals", icon: RefreshCw, label: "Renovações", roles: ["master", "admin_revenda", "vendedor", "backoffice"] },
    ]
  },
  {
    label: "Gestão",
    items: [
      { path: "/goals", icon: Target, label: "Metas", roles: ["master", "admin_revenda", "vendedor"] },
      { path: "/resellers", icon: Building2, label: "Revendas", roles: ["master"] },
      { path: "/salespeople", icon: Users, label: "Vendedores", roles: ["master", "admin_revenda"] },
      { path: "/clients", icon: Briefcase, label: "Clientes", roles: ["master", "admin_revenda", "vendedor"] },
    ]
  },
  {
    label: "Financeiro",
    items: [
      { path: "/commissions", icon: DollarSign, label: "Comissões", roles: ["master", "admin_revenda", "backoffice"] },
      { path: "/reports", icon: BarChart3, label: "Relatórios", roles: ["master", "admin_revenda", "backoffice"] },
    ]
  },
  {
    label: "Aprendizado",
    items: [
      { path: "/trainings", icon: GraduationCap, label: "Treinamentos", roles: ["master", "admin_revenda", "vendedor"] },
    ]
  },
  {
    label: "Ferramentas",
    items: [
      { path: "/tools", icon: Wrench, label: "Ferramentas", roles: ["master", "admin_revenda", "vendedor"] },
      { path: "/rural", icon: Layers, label: "Seguro Rural", roles: ["master", "admin_revenda", "vendedor"] },
      { path: "/ai-commercial", icon: Zap, label: "IA Comercial", roles: ["master", "admin_revenda", "vendedor"] },
    ]
  },
];

export default function Sidebar({ userRole }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const filteredGroups = navGroups.map(g => ({
    ...g,
    items: g.items.filter(i => i.roles.includes(userRole))
  })).filter(g => g.items.length > 0);

  return (
    <aside className={cn(
      "flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-300 shrink-0 h-screen sticky top-0",
      collapsed ? "w-16" : "w-60"
    )}>
      {/* Logo */}
      <div className={cn("flex items-center gap-3 px-4 py-5 border-b border-sidebar-border", collapsed && "justify-center px-2")}>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-xl font-heading font-bold text-primary">W</span>
          <span className="text-xl font-heading font-bold text-secondary">A</span>
        </div>
        {!collapsed && (
          <div>
            <p className="text-[13px] font-heading font-bold text-foreground leading-tight">Wallerius Agro</p>
            <p className="text-[10px] text-muted-foreground leading-tight">OS Comercial</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {filteredGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-2 mb-1">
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
                      "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all",
                      collapsed && "justify-center px-2",
                      active
                        ? "bg-primary/15 text-primary font-semibold"
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <Icon className={cn("shrink-0", active ? "text-primary" : "", collapsed ? "h-5 w-5" : "h-4 w-4")} />
                    {!collapsed && <span>{item.label}</span>}
                    {active && !collapsed && <div className="ml-auto h-1.5 w-1.5 rounded-full bg-secondary" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Collapse toggle */}
      <div className="p-3 border-t border-sidebar-border">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn("flex items-center gap-2 w-full px-2 py-2 rounded-lg text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors", collapsed && "justify-center")}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!collapsed && <span className="text-xs">Recolher</span>}
        </button>
      </div>
    </aside>
  );
}