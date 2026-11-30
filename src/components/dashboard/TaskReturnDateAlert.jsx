import { useMemo } from "react";
import { CalendarClock } from "lucide-react";
import { parseDateOnly } from "@/lib/dateFormat";

const OPEN_EXCLUDED_STAGES = ["closed_won", "closed_lost"];

export default function TaskReturnDateAlert({ tasks = [], userMap = {}, executive = false }) {
  const items = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const limit = new Date(now);
    limit.setDate(now.getDate() + 3);
    // Datas sem hora são lidas como locais (evita o deslocamento de 1 dia do fuso).
    return tasks
      .filter((t) => t.return_date && !OPEN_EXCLUDED_STAGES.includes(t.stage))
      .filter((t) => { const d = parseDateOnly(t.return_date); return d && d <= limit; })
      .map((t) => ({ ...t, overdue: parseDateOnly(t.return_date) < now }))
      .sort((a, b) => parseDateOnly(a.return_date) - parseDateOnly(b.return_date));
  }, [tasks]);

  if (items.length === 0 && !executive) return null;

  const overdueCount = items.filter((t) => t.overdue).length;
  const sellerLabel = (t) => userMap[t.assignee_email] || t.assignee_name || t.assignee_email || "-";

  return (
    <div className={executive ? "dashboard-panel border-l-[3px] border-l-dashboard-attention/70 p-4 sm:p-5" : "min-w-0 rounded-xl border border-chart-3/30 bg-chart-3/5 p-4"}>
      <div className={`flex items-center gap-2 ${executive ? "mb-2" : "mb-3"}`}>
        <CalendarClock className={`size-4 shrink-0 ${executive ? "text-dashboard-attention" : "text-chart-3"}`} aria-hidden="true" />
        <h3 className={`font-heading font-semibold ${executive ? "text-base" : "text-sm text-chart-3"}`}>
          {items.length === 0 ? "Retorno de tarefas" : `${items.length} tarefa${items.length !== 1 ? "s" : ""} com retorno próximo ou vencido`}
          {overdueCount > 0 && !executive && <span className="text-destructive"> ({overdueCount} vencida{overdueCount > 1 ? "s" : ""})</span>}
        </h3>
        {overdueCount > 0 && executive && <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">{overdueCount} vencida{overdueCount !== 1 ? "s" : ""}</span>}
      </div>
      {items.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma tarefa com retorno pendente</p>}
      <div className={`overflow-y-auto ${executive ? "max-h-36 divide-y divide-border pr-1" : "max-h-40 space-y-1.5"}`}>
        {items.slice(0, 8).map((t) => (
          <div
            key={t.id}
            className={executive ? "flex min-h-9 items-center justify-between gap-3 py-1 text-[13px]" : `flex items-center justify-between rounded-lg border bg-card px-2 py-1.5 text-xs ${t.overdue ? "border-destructive/20" : "border-chart-3/10"}`}
          >
            <div className={executive ? "grid min-w-0 gap-0.5 min-[440px]:flex min-[440px]:items-center min-[440px]:gap-2" : "flex items-center gap-2 min-w-0"}>
              <span className="text-foreground font-medium truncate" title={executive ? t.title : undefined}>{t.title}</span>
              <span className={executive ? "min-w-0 truncate text-muted-foreground" : "text-muted-foreground italic shrink-0"} title={executive ? sellerLabel(t) : undefined}>{sellerLabel(t)}</span>
            </div>
            <span className={`ml-2 shrink-0 font-medium tabular-nums ${t.overdue ? "text-destructive" : executive ? "text-muted-foreground" : "text-chart-3"}`}>
              {parseDateOnly(t.return_date)?.toLocaleDateString("pt-BR")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}