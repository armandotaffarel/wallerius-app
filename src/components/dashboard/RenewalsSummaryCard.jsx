import { useMemo } from "react";
import { Clock } from "lucide-react";

export default function RenewalsSummaryCard({ renewals = [] }) {
  const upcoming = useMemo(() => {
    const now = new Date();
    const limit = new Date();
    limit.setDate(now.getDate() + 30);
    return renewals
      .filter(r => r.expiry_date && !["renewed", "cancelled"].includes(r.status))
      .filter(r => new Date(r.expiry_date) >= now && new Date(r.expiry_date) <= limit)
      .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));
  }, [renewals]);

  const totalPremium = upcoming.reduce((s, r) => s + (r.premium || 0), 0);
  const fmt = v => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="h-4 w-4 text-chart-3" />
        <h3 className="text-sm font-heading font-semibold text-foreground">Renovações — Próximos 30 Dias</h3>
      </div>
      <p className="text-2xl font-heading font-bold text-foreground mb-1">{upcoming.length}</p>
      <p className="text-xs text-muted-foreground mb-4">apólices vencendo · {fmt(totalPremium)} em prêmio</p>
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {upcoming.slice(0, 8).map(r => (
          <div key={r.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-muted/30">
            <span className="text-foreground font-medium truncate">{r.client_name || "-"}</span>
            <span className="text-muted-foreground shrink-0 ml-2">{new Date(r.expiry_date).toLocaleDateString("pt-BR")}</span>
          </div>
        ))}
        {upcoming.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">Nenhuma renovação vencendo nos próximos 30 dias</p>
        )}
      </div>
    </div>
  );
}