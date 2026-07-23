import { cn } from "@/lib/utils";

const COLOR_STYLES = {
  primary: "text-primary bg-primary/10",
  secondary: "text-secondary bg-secondary/10",
  chart3: "text-chart-3 bg-chart-3/10",
  destructive: "text-destructive bg-destructive/10",
};

// Cartão de métrica padrão do sistema — usado em todos os dashboards (Master,
// Revenda, Operador, Vendedor) para garantir um formato corporativo unificado.
export default function StatCard({ icon: Icon, label, value, sub, color = "primary", className }) {
  return (
    <div className={cn("bg-card border border-border rounded-xl p-5 flex items-center gap-4 hover:border-primary/20 transition-colors", className)}>
      {Icon && (
        <div className={cn("h-11 w-11 rounded-xl flex items-center justify-center shrink-0", COLOR_STYLES[color] || COLOR_STYLES.primary)}>
          <Icon className="h-5 w-5" />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider truncate">{label}</p>
        <p className="text-xl font-heading font-bold text-foreground">{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground truncate">{sub}</p>}
      </div>
    </div>
  );
}