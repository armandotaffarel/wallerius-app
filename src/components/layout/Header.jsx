import { useState } from "react";
import { Search, LogOut, ChevronDown, Shield, User, Users, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { base44 } from "@/api/base44Client";
import NotificationsPanel from "./NotificationsPanel";

const roleLabels = {
  master: { label: "Master", icon: Shield, color: "text-chart-3" },
  admin_revenda: { label: "Admin Revenda", icon: Users, color: "text-primary" },
  vendedor: { label: "Vendedor", icon: User, color: "text-secondary" },
  backoffice: { label: "Backoffice", icon: Eye, color: "text-muted-foreground" },
};

export default function Header({ user }) {
  const roleInfo = roleLabels[user?.role] || roleLabels.vendedor;
  const RoleIcon = roleInfo.icon;

  return (
    <header className="h-14 border-b border-border bg-card/50 backdrop-blur-sm flex items-center gap-4 px-6 sticky top-0 z-30">
      {/* Search */}
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Buscar clientes, apólices, cotações… (Ctrl+K)"
          className="pl-9 h-8 text-sm bg-muted/30 border-border/50 focus:bg-muted/60"
        />
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <NotificationsPanel />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 h-9 px-3 hover:bg-muted/50">
              <div className="h-7 w-7 rounded-full bg-primary/20 flex items-center justify-center">
                <span className="text-xs font-semibold text-primary">
                  {user?.full_name?.charAt(0)?.toUpperCase() || "U"}
                </span>
              </div>
              <div className="hidden md:flex flex-col items-start">
                <span className="text-xs font-semibold text-foreground leading-tight">
                  {user?.full_name || "Usuário"}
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
            <DropdownMenuLabel className="text-xs text-muted-foreground">{user?.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => base44.auth.logout()} className="text-destructive cursor-pointer">
              <LogOut className="h-4 w-4 mr-2" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}