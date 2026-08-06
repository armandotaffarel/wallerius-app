import { cn } from "@/lib/utils";

// Paleta padrão do sistema — cards em bg-card, acento primary (azul) e secondary (verde).
const PALETTE = {
  premio:   { iconBg: "bg-primary/10",   iconText: "text-primary",   value: "text-foreground", accent: "text-primary" },
  apolices: { iconBg: "bg-secondary/10", iconText: "text-secondary", value: "text-foreground", accent: "text-secondary" },
  cotacoes: { iconBg: "bg-chart-3/10",   iconText: "text-chart-3",    value: "text-foreground", accent: "text-chart-3" },
  revendas: { iconBg: "bg-chart-4/10",   iconText: "text-chart-4",    value: "text-foreground", accent: "text-chart-4" },
};

export default function MasterStatCard({ icon: Icon, label, value, sub, palette = "premio", trend, trendDirection = "neutral", className }) {
  const p = PALETTE[palette] || PALETTE.premio;
  const trendColor = trendDirection === "up" ? "text-secondary" : trendDirection === "down" ? "text-destructive" : "text-muted-foreground";
  return (
    <div className={cn(
      "relative overflow-hidden bg-card border border-border rounded-lg p-5",
      "transition-colors duration-200 hover:border-primary/40",
      className
    )}>
      <div className="relative flex items-start gap-3.5">
        {Icon && (
          <div className={cn("h-11 w-11 rounded-md flex items-center justify-center shrink-0 border border-border", p.iconBg)}>
            <Icon className={cn("h-5 w-5", p.iconText)} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.12em] truncate">{label}</p>
          <p className={cn("text-2xl font-heading font-semibold leading-tight mt-1", p.value)}>{value}</p>
          <div className="flex items-center gap-2 mt-1.5">
            {sub && <p className="text-[11px] text-muted-foreground truncate">{sub}</p>}
            {trend !== undefined && trend !== null && (
              <span className={cn("text-[11px] font-medium", trendColor)}>{trend}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}