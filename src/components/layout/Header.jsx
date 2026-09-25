import { LogOut, ChevronDown, Shield, User, Users, Eye, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { base44 } from "@/api/base44Client";
import NotificationsPanel from "./NotificationsPanel";
import GlobalSearch from "./GlobalSearch";
import { getUserDisplayName } from "@/lib/userDisplay";

const roleLabels = {
  master: { label: "Master", icon: Shield, color: "text-amber-400" },
  admin_revenda: { label: "Admin Revenda", icon: Users, color: "text-primary" },
  vendedor: { label: "Vendedor", icon: User, color: "text-secondary" },
  backoffice: { label: "Backoffice", icon: Eye, color: "text-muted-foreground" },
  preposto: { label: "Preposto", icon: User, color: "text-chart-4" },
};

export default function Header({ user, onMenuClick }) {
  const roleInfo = roleLabels[user?.role] || roleLabels.vendedor;
  const RoleIcon = roleInfo.icon;
  const displayName = getUserDisplayName(user);

  return (
    <header className="h-16 border-b border-border bg-card/70 backdrop-blur-md flex items-center gap-4 px-6 sticky top-0 z-30">
      <button type="button" aria-label="Abrir menu" onClick={onMenuClick} className="md:hidden rounded-md p-2 text-foreground hover:bg-muted"><Menu className="h-5 w-5" /></button>
      <GlobalSearch />
      <div className="flex items-center gap-2 ml-auto">
        <NotificationsPanel />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 h-10 px-2.5 hover:bg-accent rounded-xl">
              <div className="h-8 w-8 rounded-lg bg-primary/15 flex items-center justify-center">
                <span className="text-sm font-bold text-primary">
                  {displayName.charAt(0)?.toUpperCase() || "U"}
                </span>
              </div>
              <div className="hidden md:flex flex-col items-start">
                <span className="text-sm font-semibold text-foreground leading-tight">
                  {displayName}
                </span>
                <span className={`text-[10px] leading-tight flex items-center gap-1 ${roleInfo.color}`}>
                  <RoleIcon className="h-2.5 w-2.5" />
                  {roleInfo.label}
                </span>
              </div>
              <ChevronDown className="h-3 w-3 text-muted-foreground hidden md:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">{user?.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => base44.auth.logout()} className="text-destructive cursor-pointer text-sm">
              <LogOut className="h-3.5 w-3.5 mr-2" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}