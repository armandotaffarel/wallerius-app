import { Link, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard, FileText, Calculator, Target,
  GraduationCap, BarChart3, DollarSign, ChevronLeft, ChevronRight,
  Wrench, RefreshCw, ClipboardList, Briefcase,
  Shield, Zap, CheckSquare, Folder, Network, Building2, MessageSquare, History, ScanSearch, Users, Ban, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import { canUser } from "@/lib/permissions";

const navGroups = [
  {
    label: "Principal",
    items: [
      // Gestão vê a visão geral consolidada da operação.
      { path: "/", icon: LayoutDashboard, label: "Visão Geral", permKey: "dashboard", excludeRoles: ["vendedor", "preposto", "revenda", "admin_revenda"] },
      // Vendedores e revendas veem a própria visão geral (só os números deles).
      { path: "/", icon: LayoutDashboard, label: "Visão Geral", permKey: "overview", roles: ["vendedor", "preposto", "revenda", "admin_revenda"] },
      { path: "/dashboard", icon: BarChart3, label: "Dashboard Geral", permKey: "dashboard", roles: ["master"] }
    ]
  },
  {
    label: "Comercial",
    items: [
      { path: "/crm", icon: ClipboardList, label: "CRM", permKey: "crm" },
      { path: "/cotacoes", icon: Calculator, label: "Cotações", permKey: "quotes" },
      { path: "/renovacoes-empresariais", icon: Building2, label: "Renovações Empresariais", permKey: "renovations_empresariais", roles: ["master"] },
      { path: "/apolices", icon: FileText, label: "Apólices", permKey: "policies" },
      { path: "/renovacoes", icon: RefreshCw, label: "Renovações", permKey: "renewals" },
      { path: "/documentos", icon: Folder, label: "Documentos", permKey: "documents" },
      { path: "/central-vendedores", icon: Users, label: "Central de Vendedores", permKey: "sales_central", isNew: true }
    ]
  },
  {
    label: "Gestão",
    items: [
      { path: "/metas", icon: Target, label: "Metas", permKey: "goals" },
      { path: "/performance-vendedores", icon: BarChart3, label: "Performance Vendedores", permKey: "performance_junior" },
      { path: "/vinculacoes", icon: Network, label: "Gestão de Acessos", permKey: "vinculacoes" },
      { path: "/clientes", icon: Briefcase, label: "Clientes", permKey: "clients" },
      { path: "/ramos", icon: ClipboardList, label: "Ramos de Seguro", permKey: "insurance_lines" },
      { path: "/seguradoras", icon: Shield, label: "Seguradoras", permKey: "insurers" },
      { path: "/validador", icon: ScanSearch, label: "Validador do Sistema", permKey: "tools", roles: ["backoffice", "master"] }
    ]
  },
  {
    label: "Financeiro",
    items: [
      { path: "/fechamentos", icon: DollarSign, label: "Fechamentos", permKey: "closings", roles: ["master"] },
      { path: "/comissoes", icon: DollarSign, label: "Comissões", permKey: "commissions", roles: ["master"] },
      { path: "/relatorios", icon: BarChart3, label: "Relatórios", permKey: "reports", roles: ["master"] },
      { path: "/gestao-apolices", icon: Shield, label: "Gestão de Apólices", permKey: "gestao_apolices", roles: ["master"] },
      { path: "/cancelamentos", icon: Ban, label: "Cancelamentos", permKey: "cancellations", roles: ["master", "backoffice"] }
    ]
  },
  {
    label: "Aprendizado",
    items: [
      { path: "/treinamentos", icon: GraduationCap, label: "Treinamentos", permKey: "trainings" }
    ]
  },
  {
    label: "Ferramentas",
    items: [
      { path: "/ferramentas", icon: Wrench, label: "Ferramentas", permKey: "tools" }
    ]
  },
];

export default function Sidebar({ user, userRole }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const navRef = useRef(null);

  // O menu tem rolagem própria: ao trocar de tela ele volta ao topo, senão os
  // primeiros itens (Início, CRM, Cotações...) ficam escondidos.
  useEffect(() => {
    const el = navRef.current;
    if (el) el.scrollTop = 0;
  }, [location.pathname]);

  const filterUser = user || { role: userRole };

  const filteredGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => {
        if (i.roles && !i.roles.includes(filterUser.role)) return false;
        if (i.excludeRoles && i.excludeRoles.includes(filterUser.role)) return false;
        // Itens marcados como "open" são a visão geral do próprio perfil:
        // aparecem sempre para os perfis listados em `roles`.
        if (i.open) return true;
        return canUser(filterUser, i.permKey, "read");
      })
    }))
    .filter((g) => g.items.length > 0);

  return (
    <aside className={cn(
      "sidebar-topo flex flex-col border-r border-sidebar-border transition-all duration-200 shrink-0 h-screen sticky top-0",
      collapsed ? "w-16" : "w-60"
    )}>
      <div className={cn(
        "flex items-center gap-2.5 border-b border-sidebar-border/60 h-16 px-4",
        collapsed && "justify-center px-0"
      )}>
        <img
          src="https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/3492cec74_logo_wallerius_fundo_preto-removebg-preview.png"
          alt="Wallerius App"
          className="h-8 w-8 rounded-lg shrink-0 object-contain"
        />
        {!collapsed && (
          <div>
            <p className="text-[13px] font-heading font-semibold text-white leading-tight tracking-tight">Wallerius App</p>
          </div>
        )}
      </div>

      <nav ref={navRef} className="flex-1 overflow-y-auto py-4 px-3 space-y-5 kanban-scrollbar">
        {filteredGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="text-[10px] font-semibold text-slate-400/70 uppercase tracking-[0.18em] px-2 mb-2">
                {group.label}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.path === '/' ? location.pathname === '/' : location.pathname === item.path || location.pathname.startsWith(item.path + '/');
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-all",
                      active
                        ? "bg-primary text-primary-foreground font-semibold shadow-soft"
                        : "text-slate-300/90 hover:bg-white/5 hover:text-white",
                      collapsed && "justify-center px-0"
                    )}
                  >
                    <Icon className={cn("shrink-0 h-4 w-4", !active && "text-slate-400")} />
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

      <div className="border-t border-sidebar-border/60">
        <div className="p-3">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className={cn(
              "flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs text-slate-400 hover:bg-white/5 hover:text-white transition-colors",
              collapsed && "justify-center"
            )}>
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span>Recolher</span></>}
          </button>
        </div>
      </div>
    </aside>
  );
}