import React from "react";
import { cn } from "@/lib/utils";

export default function SalesCentralKpi({ icon: Icon, label, value, sub, tone = "default", hint }) {
  const tones = {
    default: "text-foreground",
    blue: "text-primary",
    green: "text-secondary",
    orange: "text-chart-3",
    red: "text-destructive",
  };
  const iconBg = {
    default: "bg-muted text-muted-foreground",
    blue: "bg-primary/10 text-primary",
    green: "bg-secondary/10 text-secondary",
    orange: "bg-chart-3/10 text-chart-3",
    red: "bg-destructive/10 text-destructive",
  };
  return (
    <div className="bg-card border border-border rounded-xl p-4 flex items-start gap-3 shadow-soft">
      {Icon && (
        <div className={cn("h-9 w-9 rounded-lg flex items-center justify-center shrink-0", iconBg[tone])}>
          <Icon className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide truncate">{label}</p>
        <p className={cn("text-xl font-heading font-semibold leading-tight mt-0.5", tones[tone])}>{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{sub}</p>}
        {hint && <p className="text-[10px] text-muted-foreground/70 mt-1">{hint}</p>}
      </div>
    </div>
  );
}