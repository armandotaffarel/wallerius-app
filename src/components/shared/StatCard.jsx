import { cn } from "@/lib/utils";

export default function StatCard({ title, value, subtitle, icon: Icon, trend, trendUp, className }) {
  return (
    <div className={cn("bg-card border border-border rounded-xl p-5 hover:border-primary/20 transition-all duration-300 group", className)}>
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-heading font-bold text-foreground">{value}</p>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          {trend && (
            <span className={cn(
              "inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full",
              trendUp ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
            )}>
              {trendUp ? "↑" : "↓"} {trend}
            </span>
          )}
        </div>
        {Icon && (
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        )}
      </div>
    </div>
  );
}