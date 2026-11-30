import { useState, useMemo } from "react";
import { AlertTriangle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseDateOnly } from "@/lib/dateFormat";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function RenewalsPanel({ renewals = [], executive = false }) {
  const [days, setDays] = useState(30);

  const items = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const limit = new Date(now);
    limit.setDate(now.getDate() + days);
    return renewals
      .filter((r) => r.expiry_date && !["renewed", "lost", "cancelled"].includes(r.status))
      .filter((r) => { const e = parseDateOnly(r.expiry_date); return e && e >= now && e <= limit; })
      .map((r) => ({ ...r, urgent: parseDateOnly(r.expiry_date) <= new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) }))
      .sort((a, b) => parseDateOnly(a.expiry_date) - parseDateOnly(b.expiry_date));
  }, [renewals, days]);

  const totalPremium = items.reduce((s, r) => s + (r.premium || 0), 0);
  const urgentCount = items.filter((r) => r.urgent).length;

  return (
    <div className={executive ? `dashboard-panel border-l-[3px] p-4 sm:p-5 ${urgentCount ? "border-l-destructive/80" : "border-l-dashboard-attention/70"}` : `min-w-0 rounded-xl border p-4 ${urgentCount ? "border-destructive/30 bg-destructive/5" : "border-border bg-card"}`}>
      <div className={`flex flex-wrap items-center justify-between gap-2 ${executive ? "mb-2" : "mb-3"}`}>
        <div className="flex items-center gap-2">
          {urgentCount > 0 ? <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" /> : <Clock className={`h-4 w-4 shrink-0 ${executive ? "text-dashboard-attention" : "text-chart-3"}`} />}
          <h3 className={`font-heading font-semibold ${executive ? "text-base text-foreground" : urgentCount > 0 ? "text-sm text-destructive" : "text-sm text-foreground"}`}>
            Renovações — Próximos {days} Dias
          </h3>
        </div>
        <div className={executive ? "inline-flex rounded-md border border-border bg-muted p-0.5" : "flex gap-1"} role="group" aria-label="Prazo de renovações">
          {[7, 30].map((d) => (
            <Button key={d} type="button" size="sm" aria-pressed={d === days} variant={executive ? "ghost" : days === d ? "default" : "outline"}
              className={`h-6 px-2 text-[11px] ${executive && days === d ? "bg-card text-primary shadow-sm hover:bg-card hover:text-primary" : ""}`} onClick={() => setDays(d)}>
              {d}d
            </Button>
          ))}
        </div>
      </div>
      <p className={`text-xs text-muted-foreground ${executive ? "mb-1" : "mb-3"}`}>
        {items.length} apólice{items.length !== 1 ? "s" : ""} vencendo · {fmt(totalPremium)} em prêmio
        {urgentCount > 0 && <span className="text-destructive font-medium"> · {urgentCount} em até 7 dias</span>}
      </p>
      <div className={`overflow-y-auto ${executive ? "max-h-36 divide-y divide-border pr-1" : "max-h-48 space-y-1.5"}`}>
        {items.slice(0, 10).map((r) => (
          <div key={r.id} className={executive ? "flex min-h-9 items-center justify-between gap-3 py-1 text-[13px]" : `flex items-center justify-between rounded-lg border bg-card px-2 py-1.5 text-xs ${r.urgent ? "border-destructive/20" : "border-border/50"}`}>
            <span title={executive ? r.client_name || r.policy_number : undefined} className="truncate font-medium text-foreground">{r.client_name || r.policy_number || "-"}</span>
            <span className={`ml-2 shrink-0 font-medium tabular-nums ${r.urgent ? "text-destructive" : "text-muted-foreground"}`}>{parseDateOnly(r.expiry_date)?.toLocaleDateString("pt-BR") || "-"}</span>
          </div>
        ))}
        {items.length === 0 && <p className={`text-xs text-muted-foreground ${executive ? "pt-1" : "text-center py-4"}`}>Nenhuma renovação vencendo neste período</p>}
      </div>
    </div>
  );
}