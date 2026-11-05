import { ListChecks } from "lucide-react";
import { formatDateBR, daysDiff } from "@/lib/revendaHomeMetrics";

const sellerName = (task, sellerNames) =>
  sellerNames[task.assignee_email] || task.assignee_name || "Sem responsável";

// Tarefas ainda não concluídas, das mais atrasadas para as próximas.
export default function RevendaTarefas({ tasks = [], sellerNames = {} }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-soft h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-chart-4" />
          <h3 className="text-sm font-heading font-semibold text-foreground">Tarefas a executar</h3>
        </div>
        <span className="text-[11px] font-semibold text-chart-4 bg-chart-4/10 rounded-full px-2 py-0.5">
          {tasks.length} pendentes
        </span>
      </div>

      {tasks.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhuma tarefa pendente</p>
      ) : (
        <ul className="space-y-2">
          {tasks.slice(0, 6).map((t) => {
            const late = t.due ? daysDiff(t.due) > 0 : false;
            return (
              <li key={t.id} className="flex items-start justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 hover:bg-muted/20 transition-colors">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{t.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{sellerName(t, sellerNames)}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-muted-foreground">{t.due ? formatDateBR(t.due) : "sem data"}</p>
                  {late && <p className="text-[10px] font-semibold text-destructive">atrasada</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}