import { Link } from "react-router-dom";
import { CalendarClock, ArrowRight } from "lucide-react";
import HomeSectionCard from "./HomeSectionCard";
import { formatDateBR } from "@/lib/homeOverview";

const PRIORITY = {
  high: { label: "Alta", style: "text-destructive bg-destructive/10 border-destructive/20" },
  medium: { label: "Média", style: "text-chart-3 bg-chart-3/10 border-chart-3/20" },
  low: { label: "Baixa", style: "text-muted-foreground bg-muted border-border" },
};

export default function HomeTasksList({ tasks = [], tasksOverdue = 0, nameOf, period, error }) {
  const visible = tasks.slice(0, 6);

  return (
    <HomeSectionCard
      title="Tarefas a executar"
      subtitle={`Prazo até ${formatDateBR(period.current.end)} · ${tasksOverdue} em atraso`}
      action={
        <Link to="/crm?tab=agenda" className="text-[11px] font-medium text-primary hover:underline whitespace-nowrap">
          Ver agenda
        </Link>
      }
    >
      {error ? (
        <p className="text-xs text-destructive">Não foi possível carregar as tarefas.</p>
      ) : visible.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma tarefa pendente neste período.</p>
      ) : (
        <>
          <ul className="divide-y divide-border/60">
            {visible.map((t) => {
              const priority = PRIORITY[t.priority] || PRIORITY.low;
              const dueLabel = !t.due
                ? "Sem prazo"
                : t.daysLate > 0
                ? `${formatDateBR(t.due)} · ${t.daysLate}d atrasada`
                : formatDateBR(t.due);
              return (
                <li key={t.id}>
                  <Link
                    to="/crm?tab=agenda"
                    className="flex items-center gap-3 py-2.5 -mx-2 px-2 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <span className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <CalendarClock className="h-4 w-4 text-muted-foreground" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{t.title}</p>
                      <p className={`text-[11px] truncate ${t.daysLate > 0 ? "text-chart-3" : "text-muted-foreground"}`}>
                        {nameOf(t.assignee_email, t.assignee_name)} · {dueLabel}
                      </p>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap ${priority.style}`}>
                      {priority.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link
            to="/crm?tab=agenda"
            className="mt-auto pt-3 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
          >
            Ver as {tasks.length} tarefas
            <ArrowRight className="h-3 w-3" />
          </Link>
        </>
      )}
    </HomeSectionCard>
  );
}