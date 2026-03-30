import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Users, FileText, RefreshCw, DollarSign,
  Calculator, Brain, Building2, UserCheck, ChevronLeft, ChevronRight,
  Shield, Wheat
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/" },
  { label: "Clientes", icon: Users, path: "/clients" },
  { label: "Apólices", icon: FileText, path: "/policies" },
  { label: "Cotações", icon: Calculator, path: "/quotes" },
  { label: "Renovações", icon: RefreshCw, path: "/renewals" },
  { label: "Comissões", icon: DollarSign, path: "/commissions" },
  { label: "Revendas", icon: Building2, path: "/resellers", masterOnly: true },
  { label: "Vendedores", icon: UserCheck, path: "/salespeople" },
  { label: "Seguro Rural", icon: Wheat, path: "/rural" },
  { label: "IA Comercial", icon: Brain, path: "/ai-commercial" },
];

export default function Sidebar({ userRole }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const filteredItems = navItems.filter(item => {
    if (item.masterOnly && userRole !== "master") return false;
    return true;
  });

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 h-screen bg-sidebar border-r border-sidebar-border z-40 transition-all duration-300 flex flex-col",
        collapsed ? "w-[72px]" : "w-[260px]"
      )}
    >
      {/* Logo */}
      <div className="h-16 flex items-center px-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
            <Shield className="h-5 w-5 text-primary" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="font-heading font-bold text-sm text-foreground tracking-tight">Wallerius</span>
              <span className="text-[10px] text-primary font-medium tracking-widest uppercase">Agro OS</span>
            </div>
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {filteredItems.map((item) => {
          const isActive = location.pathname === item.path || 
            (item.path !== "/" && location.pathname.startsWith(item.path));
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-primary rounded-r-full" />
              )}
              <item.icon className={cn("h-[18px] w-[18px] flex-shrink-0", isActive && "text-primary")} />
              {!collapsed && (
                <span className="text-sm font-medium truncate">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="p-3 border-t border-sidebar-border">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center py-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
    </aside>
  );
}