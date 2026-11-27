import { useState, useMemo } from "react";
import { AlertTriangle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseDateOnly } from "@/lib/dateFormat";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function RenewalsPanel({ renewals = [], executive = false }) {
  const [days, setDays] = useState(30);

  const items = useMemo(() => {
    const now = new Date();
    const limit = new Date();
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
    <div className={`min-w-0 border rounded-xl px-4 ${executive ? "py-3" : "py-4"} ${urgentCount > 0 ? "bg-destructive/5 border-destructive/30" : executive && items.length > 0 ? "bg-dashboard-attention/5 border-dashboard-attention/15" : "bg-card border-border"}`}>
      <div className={`flex items-center justify-between gap-2 flex-wrap ${executive ? "mb-1.5" : "mb-3"}`}>
        <div className="flex items-center gap-2">
          {urgentCount > 0 ? <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" /> : <Clock className={`h-4 w-4 shrink-0 ${executive ? "text-dashboard-attention" : "text-chart-3"}`} />}
          <h3 className={`text-sm font-heading font-semibold ${urgentCount > 0 ? "text-destructive" : "text-foreground"}`}>
            Renovações — Próximos {days} Dias
          </h3>
        </div>
        <div className="flex gap-1">
          {[7, 30].map((d) => (
            <Button key={d} size="sm" variant={days === d ? "default" : "outline"} className="h-6 px-2 text-[11px]" onClick={() => setDays(d)}>
              {d}d
            </Button>
          ))}
        </div>
      </div>
      <p className={`text-xs text-muted-foreground ${executive ? "mb-1" : "mb-3"}`}>
        {items.length} apólice{items.length !== 1 ? "s" : ""} vencendo · {fmt(totalPremium)} em prêmio
        {urgentCount > 0 && <span className="text-destructive font-medium"> · {urgentCount} em até 7 dias</span>}
      </p>
      <div className={`space-y-1.5 overflow-y-auto ${executive ? "max-h-28" : "max-h-48"}`}>
        {items.slice(0, 10).map((r) => (
          <div key={r.id} className={`flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-card border ${r.urgent ? "border-destructive/20" : "border-border/50"}`}>
            <span className="text-foreground font-medium truncate">{r.client_name || r.policy_number || "-"}</span>
            <span className={`shrink-0 ml-2 font-semibold ${r.urgent ? "text-destructive" : "text-muted-foreground"}`}>{parseDateOnly(r.expiry_date)?.toLocaleDateString("pt-BR") || "-"}</span>
          </div>
        ))}
        {items.length === 0 && <p className={`text-xs text-muted-foreground ${executive ? "pt-1" : "text-center py-4"}`}>Nenhuma renovação vencendo neste período</p>}
      </div>
    </div>
  );
}