import { Phone, Calendar, Flag, MoreVertical, Edit, Trash2, AlertTriangle, CalendarClock, CheckCircle2, Circle, ListChecks } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import ClientNameLink from "@/components/crm/ClientNameLink";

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

const nextStepLabels = {
  nova_reuniao: "Nova reunião agendada",
  aguardando_retorno_cliente: "Aguardando retorno do cliente",
  sem_novo_contato: "Sem novo contato",
  outro: "Outro",
};

const DUE_SOON_MS = 3 * 24 * 60 * 60 * 1000; // 3 dias

export default function TaskCard({ task, onEdit, onDelete, onToggleComplete, onToggleChecklistItem }) {
  const isOpen = task.stage !== "closed_won" && task.stage !== "closed_lost";
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && isOpen && !task.completed;
  const isDueSoon = task.due_date && isOpen && !task.completed && !isOverdue && (new Date(task.due_date) - new Date()) <= DUE_SOON_MS;
  const checklist = task.checklist || [];
  const checklistDone = checklist.filter(i => i.done).length;

  const cardStateClass = task.completed
    ? "border-secondary/40 bg-secondary/5"
    : isOverdue
      ? "border-destructive/60 bg-destructive/10 ring-1 ring-destructive/20"
      : isDueSoon
        ? "border-chart-3/60 bg-chart-3/10 ring-1 ring-chart-3/20"
        : "border-border hover:border-primary/30";

  return (
    <div className={`bg-background border rounded-lg p-3 transition-colors ${cardStateClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            onClick={e => { e.stopPropagation(); onToggleComplete?.(); }}
            title={task.completed ? "Marcar como não realizado" : "Marcar compromisso como realizado"}
            className="shrink-0"
          >
            {task.completed
              ? <CheckCircle2 className="h-3.5 w-3.5 text-secondary" />
              : <Circle className="h-3.5 w-3.5 text-muted-foreground/50" />}
          </button>
          {isOverdue && <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />}
          {isDueSoon && <AlertTriangle className="h-3.5 w-3.5 text-chart-3 shrink-0" />}
          <p className={`text-sm font-semibold leading-tight truncate ${task.completed ? "text-muted-foreground line-through" : "text-foreground"}`}>{task.title}</p>
        </div>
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

      {task.client_name && (
        <p className="text-[11px] text-muted-foreground mt-0.5">
          <ClientNameLink clientId={task.client_id} name={task.client_name} className="text-muted-foreground hover:text-primary" />
        </p>
      )}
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
          <div className={`flex items-center gap-1 text-[10px] ${isOverdue ? "text-destructive font-semibold" : isDueSoon ? "text-chart-3 font-semibold" : "text-muted-foreground"}`}>
            <Calendar className="h-2.5 w-2.5" />
            {new Date(task.due_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
            {isOverdue && " · Vencida"}
            {isDueSoon && " · Vence em breve"}
          </div>
        )}
        {task.return_date && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground" title="Data de retorno">
            <CalendarClock className="h-2.5 w-2.5" />
            {new Date(task.return_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
          </div>
        )}
        {task.priority && (
          <div className={`flex items-center gap-1 text-[10px] ${priorityColors[task.priority]}`}>
            <Flag className="h-2.5 w-2.5" />
            {task.priority === "high" ? "Alta" : task.priority === "medium" ? "Média" : "Baixa"}
          </div>
        )}
      </div>
      {checklist.length > 0 && (
        <div className="mt-2 pt-1.5 border-t border-border/40">
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-1">
            <ListChecks className="h-2.5 w-2.5" />
            Checklist {checklistDone}/{checklist.length}
          </div>
          <div className="space-y-0.5">
            {checklist.map((item, index) => (
              <button
                key={index}
                onClick={e => { e.stopPropagation(); onToggleChecklistItem?.(index); }}
                className="flex items-center gap-1.5 w-full text-left"
              >
                {item.done
                  ? <CheckCircle2 className="h-2.5 w-2.5 text-secondary shrink-0" />
                  : <Circle className="h-2.5 w-2.5 text-muted-foreground/50 shrink-0" />}
                <span className={`text-[10px] truncate ${item.done ? "text-muted-foreground line-through" : "text-foreground"}`}>{item.text}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {task.completed && task.next_step && (
        <div className="mt-1.5 pt-1.5 border-t border-border/40 text-[10px] text-secondary flex items-center gap-1">
          <CheckCircle2 className="h-2.5 w-2.5" />
          {nextStepLabels[task.next_step] || task.next_step}
          {task.next_step === "nova_reuniao" && task.next_step_date && (
            <span>· {new Date(task.next_step_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-border/40">
        <p className="text-[10px] text-muted-foreground/70 italic">{task.assignee_name || "-"}</p>
        {task.created_date && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground/70">
            <Calendar className="h-2.5 w-2.5" />
            {new Date(task.created_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
          </div>
        )}
      </div>
    </div>
  );
}