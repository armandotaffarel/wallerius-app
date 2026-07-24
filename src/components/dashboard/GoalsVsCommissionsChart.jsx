import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { policyCommissionValue, policyMonthKey } from "@/lib/commissionCalc";

export default function GoalsVsCommissionsChart({ goals = [], policies = [] }) {
  const chartData = useMemo(() => {
    const byMonth = {};
    goals.filter(g => g.type === "monthly").forEach(g => {
      const key = (g.period_start || "").slice(0, 7);
      if (!key) return;
      byMonth[key] = byMonth[key] || { month: key, meta: 0, comissao: 0 };
      byMonth[key].meta += g.value || 0;
    });
    policies.forEach(p => {
      const key = policyMonthKey(p);
      if (!key) return;
      byMonth[key] = byMonth[key] || { month: key, meta: 0, comissao: 0 };
      byMonth[key].comissao += policyCommissionValue(p);
    });
    return Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  }, [goals, policies]);

  const fmt = v => `R$ ${(v / 1000).toFixed(0)}k`;

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-heading font-semibold text-foreground mb-4">Metas Mensais x Comissões Efetivadas</h3>
      {chartData.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-16">Sem dados suficientes de metas ou comissões</p>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData}>
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
            <Tooltip formatter={v => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }} itemStyle={{ color: "#fff" }} labelStyle={{ color: "#fff" }} />
            <Legend wrapperStyle={{ fontSize: 11 }} formatter={v => v === "meta" ? "Meta" : "Comissão"} />
            <Bar dataKey="meta" fill="hsl(217 91% 60%)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="comissao" fill="hsl(142 71% 45%)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}