import { Phone, Calendar, Flag, MoreVertical, Edit, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const productLabels = {
  rural: "Rural", equipment: "Equipamentos", patrimonial: "Patrimonial",
  fleet: "Frota", life: "Vida", auto: "Auto", liability: "RC Geral",
  corporate: "Empresarial", other: "Outros"
};

const priorityColors = {
  low: "text-muted-foreground",
  medium: "text-chart-3",
  high: "text-destructive",
};

export default function TaskCard({ task, onEdit, onDelete }) {
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.stage !== "closed_won" && task.stage !== "closed_lost";

  return (
    <div className="bg-background border border-border rounded-lg p-3 hover:border-primary/30 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-foreground leading-tight">{task.title}</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 -mr-1" onClick={e => e.stopPropagation()}>
              <MoreVertical className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}><Edit className="h-3.5 w-3.5 mr-2" />Editar</DropdownMenuItem>
            <DropdownMenuItem onClick={onDelete} className="text-destructive"><Trash2 className="h-3.5 w-3.5 mr-2" />Excluir</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {task.client_name && <p className="text-[11px] text-muted-foreground mt-0.5">{task.client_name}</p>}
      {task.product && <p className="text-[10px] text-muted-foreground/70 mt-0.5">{productLabels[task.product] || task.product}</p>}

      {task.estimated_premium > 0 && (
        <p className="text-xs font-semibold text-secondary mt-1.5">R$ {task.estimated_premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
      )}

      <div className="flex items-center gap-3 mt-2 flex-wrap">
        {task.client_phone && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Phone className="h-2.5 w-2.5" />{task.client_phone}
          </div>
        )}
        {task.due_date && (
          <div className={`flex items-center gap-1 text-[10px] ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
            <Calendar className="h-2.5 w-2.5" />
            {new Date(task.due_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
          </div>
        )}
        {task.priority && (
          <div className={`flex items-center gap-1 text-[10px] ${priorityColors[task.priority]}`}>
            <Flag className="h-2.5 w-2.5" />
            {task.priority === "high" ? "Alta" : task.priority === "medium" ? "Média" : "Baixa"}
          </div>
        )}
      </div>
    </div>
  );
}