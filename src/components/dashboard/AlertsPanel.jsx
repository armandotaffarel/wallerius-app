import { AlertTriangle, Clock, TrendingDown, FileWarning } from "lucide-react";
import { cn } from "@/lib/utils";

const alerts = [
  { icon: Clock, text: "12 apólices vencem nos próximos 7 dias", type: "critical" },
  { icon: AlertTriangle, text: "3 renovações em risco de perda", type: "warning" },
  { icon: TrendingDown, text: "Revenda Pampa Seguros abaixo de 77% da meta", type: "info" },
  { icon: FileWarning, text: "5 cotações aguardando retorno há mais de 10 dias", type: "warning" },
];

const typeStyles = {
  critical: "border-destructive/30 bg-destructive/5",
  warning: "border-chart-3/30 bg-chart-3/5",
  info: "border-secondary/30 bg-secondary/5",
};

const iconStyles = {
  critical: "text-destructive",
  warning: "text-chart-3",
  info: "text-secondary",
};

export default function AlertsPanel() {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-heading font-semibold text-foreground mb-4">Alertas Críticos</h3>
      <div className="space-y-2">
        {alerts.map((alert, i) => (
          <div
            key={i}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-colors",
              typeStyles[alert.type]
            )}
          >
            <alert.icon className={cn("h-4 w-4 flex-shrink-0", iconStyles[alert.type])} />
            <p className="text-xs text-foreground">{alert.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}