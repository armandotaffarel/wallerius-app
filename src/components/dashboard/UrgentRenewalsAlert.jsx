import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";

export default function UrgentRenewalsAlert({ renewals = [] }) {
  const urgent = useMemo(() => {
    const now = new Date();
    const limit = new Date();
    limit.setDate(now.getDate() + 7);
    return renewals
      .filter((r) => r.expiry_date && !["renewed", "lost", "cancelled"].includes(r.status))
      .filter((r) => new Date(r.expiry_date) >= now && new Date(r.expiry_date) <= limit)
      .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));
  }, [renewals]);

  if (urgent.length === 0) return null;

  const totalPremium = urgent.reduce((s, r) => s + (r.premium || 0), 0);
  const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="bg-destructive/5 border border-destructive/30 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle className="h-4 w-4 text-destructive" />
        <h3 className="text-sm font-heading font-semibold text-destructive">
          {urgent.length} renovaç{urgent.length > 1 ? "ões" : "ão"} vencendo nos próximos 7 dias
        </h3>
      </div>
      <p className="text-xs text-muted-foreground mb-3">{fmt(totalPremium)} em prêmio — prioridade de venda</p>
      <div className="space-y-1.5 max-h-40 overflow-y-auto">
        {urgent.slice(0, 8).map((r) => (
          <div key={r.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-card border border-destructive/10">
            <span className="text-foreground font-medium truncate">{r.client_name || r.policy_number || "-"}</span>
            <span className="text-destructive font-semibold shrink-0 ml-2">{new Date(r.expiry_date).toLocaleDateString("pt-BR")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}