import { cn } from "@/lib/utils";

const COLOR_STYLES = {
  primary: "text-primary bg-primary/10",
  secondary: "text-secondary bg-secondary/10",
  chart2: "text-chart-2 bg-chart-2/10",
  chart3: "text-chart-3 bg-chart-3/10",
  chart4: "text-chart-4 bg-chart-4/10",
  chart5: "text-chart-5 bg-chart-5/10",
  destructive: "text-destructive bg-destructive/10",
};

// Cartão de métrica padrão do sistema — usado em todos os dashboards (Master,
// Revenda, Operador, Vendedor) para garantir um formato corporativo unificado.
export default function StatCard({ icon: Icon, label, value, sub, color = "primary", className }) {
  return (
    <div className={cn("bg-card border border-border rounded-xl p-5 flex items-center gap-4 shadow-soft hover:shadow-soft-lg hover:border-primary/30 transition-all", className)}>
      {Icon && (
        <div className={cn("h-12 w-12 rounded-xl flex items-center justify-center shrink-0", COLOR_STYLES[color] || COLOR_STYLES.primary)}>
          <Icon className="h-5 w-5" />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider truncate">{label}</p>
        <p className="text-2xl font-heading font-bold text-foreground leading-tight">{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground truncate mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}