import { cn } from "@/lib/utils";

// Card de KPI do CRM no padrão dos mockups: acento colorido à esquerda,
// rótulo uppercase, valor grande em negrito e subtexto.
const TONE_VAR = {
  blue: "var(--primary)",
  green: "var(--secondary)",
  orange: "var(--chart-3)",
  red: "var(--destructive)",
  purple: "var(--chart-4)",
  default: "var(--muted-foreground)",
};
const TONE_TEXT = {
  blue: "text-primary",
  green: "text-secondary",
  orange: "text-chart-3",
  red: "text-destructive",
  purple: "text-chart-4",
  default: "text-foreground",
};

export default function CrmKpiCard({ label, value, sub, tone = "default", icon: Icon }) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 shadow-soft relative overflow-hidden">
      <span
        className="absolute left-0 top-0 bottom-0 w-1"
        style={{ backgroundColor: `hsl(${TONE_VAR[tone]})` }}
      />
      {Icon && (
        <Icon
          className={cn("absolute top-3 right-3 h-4 w-4 opacity-40", TONE_TEXT[tone])}
          style={{ width: 16, height: 16 }}
        />
      )}
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider truncate">
        {label}
      </p>
      <p className={cn("text-2xl font-heading font-bold leading-tight mt-1", TONE_TEXT[tone])}>
        {value}
      </p>
      {sub && <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{sub}</p>}
    </div>
  );
}