import { MoreHorizontal, Phone, Mail } from "lucide-react";
import StatusBadge from "../shared/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function ClientTable({ clients, onEdit, onDelete }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Cliente</th>
              <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">CPF/CNPJ</th>
              <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden md:table-cell">Contato</th>
              <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden lg:table-cell">Cidade/UF</th>
              <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Status</th>
              <th className="text-right text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Ações</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                <td className="px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground">{c.type}</p>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground font-mono">{c.cpf_cnpj}</td>
                <td className="px-4 py-3 hidden md:table-cell">
                  <div className="space-y-0.5">
                    {c.phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{c.phone}</span>
                      </div>
                    )}
                    {c.email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{c.email}</span>
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell text-sm text-muted-foreground">
                  {c.city}{c.state ? ` / ${c.state}` : ""}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={c.lead_status} />
                </td>
                <td className="px-4 py-3 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bg-popover border-border">
                      <DropdownMenuItem onClick={() => onEdit?.(c)}>Editar</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => onDelete?.(c)} className="text-destructive">Excluir</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {clients.length === 0 && (
        <div className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Nenhum cliente encontrado</p>
        </div>
      )}
    </div>
  );
}