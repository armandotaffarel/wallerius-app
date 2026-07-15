import { useMemo } from "react";
import { CalendarClock } from "lucide-react";

const OPEN_EXCLUDED_STAGES = ["closed_won", "closed_lost"];

export default function TaskReturnDateAlert({ tasks = [], userMap = {} }) {
  const items = useMemo(() => {
    const now = new Date();
    const limit = new Date();
    limit.setDate(now.getDate() + 3);
    return tasks
      .filter((t) => t.return_date && !OPEN_EXCLUDED_STAGES.includes(t.stage))
      .filter((t) => new Date(t.return_date) <= limit)
      .map((t) => ({ ...t, overdue: new Date(t.return_date) < now }))
      .sort((a, b) => new Date(a.return_date) - new Date(b.return_date));
  }, [tasks]);

  if (items.length === 0) return null;

  const overdueCount = items.filter((t) => t.overdue).length;
  const sellerLabel = (t) => userMap[t.assignee_email] || t.assignee_name || t.assignee_email || "-";

  return (
    <div className="bg-chart-3/5 border border-chart-3/30 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <CalendarClock className="h-4 w-4 text-chart-3" />
        <h3 className="text-sm font-heading font-semibold text-chart-3">
          {items.length} tarefa{items.length > 1 ? "s" : ""} com retorno próximo ou vencido
          {overdueCount > 0 && <span className="text-destructive"> ({overdueCount} vencida{overdueCount > 1 ? "s" : ""})</span>}
        </h3>
      </div>
      <div className="space-y-1.5 max-h-40 overflow-y-auto">
        {items.slice(0, 8).map((t) => (
          <div
            key={t.id}
            className={`flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-card border ${t.overdue ? "border-destructive/20" : "border-chart-3/10"}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-foreground font-medium truncate">{t.title}</span>
              <span className="text-muted-foreground italic shrink-0">{sellerLabel(t)}</span>
            </div>
            <span className={`font-semibold shrink-0 ml-2 ${t.overdue ? "text-destructive" : "text-chart-3"}`}>
              {new Date(t.return_date).toLocaleDateString("pt-BR")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}