import { AlertTriangle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export default function MasterDashboardAlerts({ alerts, onSelect }) {
  return (
    <section aria-labelledby="master-alerts-title" className="min-w-0 p-4 sm:p-5">
      <h2 id="master-alerts-title" className="flex items-center gap-2 font-heading text-base font-semibold leading-tight">
        <AlertTriangle className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /> Alertas Automáticos
      </h2>
      {alerts.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nenhum alerta no momento</p> : (
        <ul className="mt-3 divide-y divide-border">
          {alerts.map((alert, i) => (
            <li key={i}>
              <button type="button" title={alert.to ? "Abrir registro" : undefined} onClick={alert.to ? () => onSelect(alert.to) : undefined}
                className="flex min-h-12 w-full items-center gap-2 rounded-md py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", alert.type === "critical" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary")}>
                  <span className="sr-only">{alert.type === "critical" ? "Atenção: " : "Informativo: "}</span>
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 break-words leading-snug">{alert.msg}</span>
                {alert.to && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}