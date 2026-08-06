import { useState, useEffect, useMemo } from "react";
import { BarChart3 } from "lucide-react";
import { base44 } from "@/api/base44Client";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function SalespersonProductivityPanel({ quotes }) {
  const [userInfo, setUserInfo] = useState({});

  useEffect(() => {
    base44.entities.User.list().then((users) => {
      setUserInfo(Object.fromEntries(users.map((u) => [u.email, { name: u.nickname || u.display_name || u.full_name, target: u.monthly_sales_target || 0 }])));
    });
  }, []);

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const ranking = useMemo(() => {
    const closedThisMonth = quotes.filter((q) => q.negotiation_closed_at && q.negotiation_closed_at.slice(0, 7) === monthKey);
    const map = {};
    closedThisMonth.forEach((q) => {
      const email = q.salesperson_email || "sem_email";
      if (!map[email]) {
        const info = userInfo[email];
        map[email] = { email, name: info?.name || q.salesperson_name || email, target: info?.target || 0, count: 0, volume: 0 };
      }
      map[email].count += 1;
      map[email].volume += q.total_premium || q.net_premium || 0;
    });
    return Object.values(map).sort((a, b) => b.volume - a.volume);
  }, [quotes, monthKey, userInfo]);

  return (
    <div className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center gap-2 mb-5">
        <BarChart3 className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-heading font-semibold text-foreground">Produtividade dos Vendedores — Mês Atual</h3>
      </div>
      {ranking.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhuma cotação fechada este mês</p>
      ) : (
        <div className="space-y-4">
          {ranking.map((r, i) => {
            const pct = r.target > 0 ? Math.min(100, Math.round((r.volume / r.target) * 100)) : null;
            return (
              <div key={r.email}>
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`text-xs font-bold w-6 ${i === 0 ? "text-primary" : "text-muted-foreground"}`}>#{i + 1}</span>
                    <span className="font-medium text-foreground truncate">{r.name}</span>
                    <span className="text-[11px] text-muted-foreground shrink-0 hidden sm:inline">{r.count} cotação(ões) fechada(s)</span>
                  </div>
                  <span className="text-sm font-bold text-foreground shrink-0">
                    {fmt(r.volume)}{r.target > 0 && <span className="text-[11px] font-normal text-muted-foreground"> / {fmt(r.target)}</span>}
                  </span>
                </div>
                {pct !== null && (
                  <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${pct >= 100 ? "bg-secondary" : pct >= 50 ? "bg-primary" : "bg-muted-foreground/50"}`} style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}