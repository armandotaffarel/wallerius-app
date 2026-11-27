import { AlertTriangle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export default function MasterDashboardAlerts({ alerts, onSelect }) {
  return (
    <section aria-labelledby="master-alerts-title" className="min-w-0 border-t border-border pt-5 sm:pt-6">
      <h2 id="master-alerts-title" className="flex items-center gap-2.5 font-heading text-xl font-semibold tracking-tight sm:text-2xl">
        <AlertTriangle className="size-4 shrink-0 text-primary" aria-hidden="true" /> Alertas Automáticos
      </h2>
      {alerts.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Nenhum alerta no momento</p> : (
        <ul className="mt-4 divide-y divide-border">
          {alerts.map((alert, i) => (
            <li key={i}>
              <button type="button" title={alert.to ? "Abrir registro" : undefined} onClick={alert.to ? () => onSelect(alert.to) : undefined}
                className="flex w-full items-start gap-2.5 rounded-lg px-2 py-3.5 text-left text-sm transition-colors hover:bg-muted/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-3">
                <span className={cn("shrink-0 rounded px-2 py-0.5 text-xs font-medium", alert.type === "critical" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary")}>
                  {alert.type === "critical" ? "Atenção" : "Informativo"}
                </span>
                <span className="min-w-0 flex-1 break-words leading-snug">{alert.msg}</span>
                {alert.to && <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold leading-5 text-primary">Ver <ChevronRight className="size-3.5" aria-hidden="true" /></span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}