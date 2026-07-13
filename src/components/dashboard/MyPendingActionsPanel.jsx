import { useState, useEffect } from "react";
import { CheckSquare, RefreshCw, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

const daysUntil = (dateStr) => {
  if (!dateStr) return null;
  const diff = new Date(dateStr) - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

const urgencyStyle = (days) => {
  if (days === null) return "border-border bg-muted/20";
  if (days < 0) return "border-destructive/40 bg-destructive/10";
  if (days <= 3) return "border-destructive/30 bg-destructive/5";
  if (days <= 7) return "border-chart-3/30 bg-chart-3/5";
  return "border-border bg-muted/20";
};

const urgencyLabel = (days) => {
  if (days === null) return "Sem prazo";
  if (days < 0) return `Atrasado há ${Math.abs(days)}d`;
  if (days === 0) return "Vence hoje";
  return `${days}d restantes`;
};

export default function MyPendingActionsPanel({ user, renewals = [] }) {
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    if (!user?.email) return;
    base44.entities.Task.filter({ assignee_email: user.email }).then(setTasks).catch(() => {});
  }, [user?.email]);

  const pendingTasks = tasks
    .filter(t => !["closed_won", "closed_lost"].includes(t.stage))
    .sort((a, b) => new Date(a.due_date || "9999-12-31") - new Date(b.due_date || "9999-12-31"))
    .slice(0, 8);

  const myRenewals = renewals
    .filter(r => r.responsible_email === user?.email && !["renewed", "lost", "cancelled"].includes(r.status))
    .sort((a, b) => new Date(a.expiry_date || "9999-12-31") - new Date(b.expiry_date || "9999-12-31"))
    .slice(0, 8);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <CheckSquare className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-heading font-semibold text-foreground">Minhas Tarefas Pendentes</h3>
        </div>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {pendingTasks.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-6">Nenhuma tarefa pendente</p>
          )}
          {pendingTasks.map(t => {
            const days = daysUntil(t.due_date);
            return (
              <div key={t.id} className={cn("flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border", urgencyStyle(days))}>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{t.title}</p>
                  {t.client_name && <p className="text-[11px] text-muted-foreground truncate">{t.client_name}</p>}
                </div>
                <span className={cn("text-[11px] font-medium shrink-0", days !== null && days <= 3 ? "text-destructive" : "text-muted-foreground")}>
                  {days !== null && days < 3 && <AlertCircle className="h-3 w-3 inline mr-1" />}
                  {urgencyLabel(days)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <RefreshCw className="h-4 w-4 text-chart-3" />
          <h3 className="text-sm font-heading font-semibold text-foreground">Renovações Mais Próximas</h3>
        </div>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {myRenewals.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-6">Nenhuma renovação pendente</p>
          )}
          {myRenewals.map(r => {
            const days = daysUntil(r.expiry_date);
            return (
              <div key={r.id} className={cn("flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border", urgencyStyle(days))}>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{r.client_name || "-"}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{r.insurer || "-"}</p>
                </div>
                <span className={cn("text-[11px] font-medium shrink-0", days !== null && days <= 3 ? "text-destructive" : "text-muted-foreground")}>
                  {days !== null && days < 3 && <AlertCircle className="h-3 w-3 inline mr-1" />}
                  {urgencyLabel(days)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}