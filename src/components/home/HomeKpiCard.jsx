import { cn } from "@/lib/utils";

const TONES = {
  primary: "text-primary bg-primary/10",
  secondary: "text-secondary bg-secondary/10",
  warning: "text-chart-3 bg-chart-3/10",
  danger: "text-destructive bg-destructive/10",
};

const TRENDS = {
  up: "text-secondary bg-secondary/10 border-secondary/20",
  down: "text-destructive bg-destructive/10 border-destructive/20",
  flat: "text-muted-foreground bg-muted border-border",
};

// Cartão de indicador da tela inicial. Mantém o padrão do sistema (card claro,
// borda discreta, título em caixa alta) com a leitura de tendência do período.
export default function HomeKpiCard({ icon: Icon, label, value, sub, trend, tone = "primary", onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "w-full text-left bg-card border border-border rounded-xl p-4 shadow-soft transition-colors",
        onClick && "hover:border-primary/40 hover:shadow-soft-lg"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && (
            <span className={cn("h-8 w-8 rounded-lg flex items-center justify-center shrink-0", TONES[tone])}>
              <Icon className="h-4 w-4" />
            </span>
          )}
          <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground truncate">{label}</p>
        </div>
        {trend && (
          <span className={cn("text-[11px] font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap", TRENDS[trend.direction])}>
            {trend.text}
          </span>
        )}
      </div>
      <p className="text-2xl font-heading font-semibold text-foreground leading-tight mt-2.5">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-1 truncate">{sub}</p>}
    </Tag>
  );
}