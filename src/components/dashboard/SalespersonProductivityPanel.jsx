import { useState, useEffect, useMemo } from "react";
import { BarChart3 } from "lucide-react";
import { base44 } from "@/api/base44Client";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function SalespersonProductivityPanel({ quotes }) {
  const [userMap, setUserMap] = useState({});

  useEffect(() => {
    base44.entities.User.list().then((users) => {
      setUserMap(Object.fromEntries(users.map((u) => [u.email, u.nickname || u.display_name || u.full_name])));
    });
  }, []);

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const ranking = useMemo(() => {
    const closedThisMonth = quotes.filter((q) => q.negotiation_closed_at && q.negotiation_closed_at.slice(0, 7) === monthKey);
    const map = {};
    closedThisMonth.forEach((q) => {
      const email = q.salesperson_email || "sem_email";
      if (!map[email]) map[email] = { email, name: userMap[email] || q.salesperson_name || email, count: 0, volume: 0 };
      map[email].count += 1;
      map[email].volume += q.total_premium || q.net_premium || 0;
    });
    return Object.values(map).sort((a, b) => b.volume - a.volume);
  }, [quotes, monthKey, userMap]);

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <BarChart3 className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Produtividade dos Vendedores — Mês Atual</h3>
      </div>
      {ranking.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-6">Nenhuma cotação fechada este mês</p>
      ) : (
        <div className="space-y-3">
          {ranking.map((r, i) => (
            <div key={r.email} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-3">
                <span className={`text-xs font-bold w-5 ${i === 0 ? "text-chart-3" : "text-muted-foreground"}`}>#{i + 1}</span>
                <span className="font-medium text-foreground">{r.name}</span>
                <span className="text-[11px] text-muted-foreground">{r.count} cotação(ões) fechada(s)</span>
              </div>
              <span className="text-sm font-bold text-foreground">{fmt(r.volume)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}