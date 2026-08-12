import { Link, useLocation } from "react-router-dom";
import { useState } from "react";
import {
  LayoutDashboard, FileText, Calculator, Target,
  GraduationCap, BarChart3, DollarSign, ChevronLeft, ChevronRight,
  Wrench, RefreshCw, ClipboardList, Briefcase,
  Shield, Zap, CheckSquare, Folder, Network, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { canUser } from "@/lib/permissions";

const navGroups = [
  {
    label: "Principal",
    items: [
      { path: "/", icon: LayoutDashboard, label: "Dashboard", permKey: "dashboard" }
    ]
  },
  {
    label: "Comercial",
    items: [
      { path: "/crm", icon: ClipboardList, label: "CRM / Pipeline", permKey: "crm" },
      { path: "/tasks", icon: CheckSquare, label: "Gestão de Tarefas", permKey: "tasks" },
      { path: "/quotes", icon: Calculator, label: "Cotações", permKey: "quotes" },
      { path: "/policies", icon: FileText, label: "Apólices", permKey: "policies" },
      { path: "/renewals", icon: RefreshCw, label: "Renovações", permKey: "renewals" },
      { path: "/documents", icon: Folder, label: "Documentos", permKey: "documents" }
    ]
  },
  {
    label: "Gestão",
    items: [
      { path: "/goals", icon: Target, label: "Metas", permKey: "goals" },
      { path: "/vinculacoes", icon: Network, label: "Gestão de Acessos", permKey: "vinculacoes" },
      { path: "/clients", icon: Briefcase, label: "Clientes", permKey: "clients" },
      { path: "/insurance-lines", icon: ClipboardList, label: "Ramos de Seguro", permKey: "insurance_lines" },
      { path: "/insurers", icon: Shield, label: "Seguradoras", permKey: "insurers" }
    ]
  },
  {
    label: "Financeiro",
    items: [
      { path: "/closings", icon: DollarSign, label: "Fechamentos", permKey: "closings" },
      { path: "/commissions", icon: DollarSign, label: "Comissões", permKey: "commissions" },
      { path: "/reports", icon: BarChart3, label: "Relatórios", permKey: "reports" },
      { path: "/gestao-apolices", icon: Shield, label: "Gestão de Apólices", permKey: "gestao_apolices" }
    ]
  },
  {
    label: "Aprendizado",
    items: [
      { path: "/trainings", icon: GraduationCap, label: "Treinamentos", permKey: "trainings" }
    ]
  },
  {
    label: "Ferramentas",
    items: [
      { path: "/tools", icon: Wrench, label: "Ferramentas", permKey: "tools" },
      { path: "/ai-commercial", icon: Zap, label: "IA Comercial", permKey: "ai_commercial" }
    ]
  },
  {
    label: "Área do Cliente",
    items: [
      { path: "/client-portal", icon: Shield, label: "Portal do Cliente", permKey: "client_portal" }
    ]
  },
  {
    label: "Portal do Gestor",
    items: [
      { path: "/portal-gestor", icon: Building2, label: "Portal do Gestor Parceiro", permKey: "portal_gestor" }
    ]
  }
];

export default function Sidebar({ user, userRole }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const filterUser = user || { role: userRole };

  const filteredGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => canUser(filterUser, i.permKey, "read"))
    }))
    .filter((g) => g.items.length > 0);

  return (
    <aside className={cn(
      "flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-200 shrink-0 h-screen sticky top-0",
      collapsed ? "w-14" : "w-56"
    )}>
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
                    {!collapsed && item.isNew && (
                      <span className="ml-auto text-[9px] font-bold uppercase tracking-wide bg-primary text-primary-foreground rounded-full px-1.5 py-0.5">Novo</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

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