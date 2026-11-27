import { useMemo } from "react";
import { CalendarClock } from "lucide-react";

const OPEN_EXCLUDED_STAGES = ["closed_won", "closed_lost"];

export default function TaskReturnDateAlert({ tasks = [], userMap = {}, executive = false }) {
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
    <div className={`min-w-0 rounded-xl border px-4 ${executive ? (overdueCount ? "border-destructive/20 bg-destructive/5 py-3" : "border-dashboard-attention/15 bg-dashboard-attention/5 py-3") : "border-chart-3/30 bg-chart-3/5 py-4"}`}>
      <div className={`flex items-center gap-2 ${executive ? "mb-2" : "mb-3"}`}>
        <CalendarClock className={`size-4 shrink-0 ${executive ? (overdueCount ? "text-destructive" : "text-dashboard-attention") : "text-chart-3"}`} />
        <h3 className={`text-sm font-heading font-semibold ${executive ? "text-foreground" : "text-chart-3"}`}>
          {items.length} tarefa{items.length > 1 ? "s" : ""} com retorno próximo ou vencido
          {overdueCount > 0 && <span className="text-destructive"> ({overdueCount} vencida{overdueCount > 1 ? "s" : ""})</span>}
        </h3>
      </div>
      <div className={`space-y-1.5 overflow-y-auto ${executive ? "max-h-28" : "max-h-40"}`}>
        {items.slice(0, 8).map((t) => (
          <div
            key={t.id}
            className={`flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-card border ${t.overdue ? "border-destructive/20" : "border-chart-3/10"}`}
          >
            <div className={executive ? "grid min-w-0 gap-0.5 min-[440px]:flex min-[440px]:items-center min-[440px]:gap-2" : "flex items-center gap-2 min-w-0"}>
              <span className="text-foreground font-medium truncate" title={executive ? t.title : undefined}>{t.title}</span>
              <span className={executive ? "min-w-0 truncate text-muted-foreground" : "text-muted-foreground italic shrink-0"} title={executive ? sellerLabel(t) : undefined}>{sellerLabel(t)}</span>
            </div>
            <span className={`font-semibold shrink-0 ml-2 ${t.overdue ? "text-destructive" : executive ? "text-dashboard-attention" : "text-chart-3"}`}>
              {new Date(t.return_date).toLocaleDateString("pt-BR")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}