import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export default function MonthlyPremiumComparisonChart({ policies }) {
  const { chartData, currentTotal, previousTotal } = useMemo(() => {
    const totalsByMonth = {};
    (policies || []).forEach((p) => {
      if (!p.start_date) return;
      const key = p.start_date.slice(0, 7); // YYYY-MM
      totalsByMonth[key] = (totalsByMonth[key] || 0) + (p.premium || 0);
    });

    const sortedKeys = Object.keys(totalsByMonth).sort();
    const nowKey = new Date().toISOString().slice(0, 7);
    const currentIndex = sortedKeys.indexOf(nowKey);

    const chartData = sortedKeys.map((key) => {
      const [year, month] = key.split("-");
      return {
        key,
        m: `${MONTH_LABELS[parseInt(month, 10) - 1]}/${year.slice(2)}`,
        v: totalsByMonth[key],
        isCurrent: key === nowKey,
      };
    });

    const currentTotal = currentIndex >= 0 ? totalsByMonth[sortedKeys[currentIndex]] : 0;
    const previousTotal = currentIndex > 0 ? totalsByMonth[sortedKeys[currentIndex - 1]] : 0;

    return { chartData, currentTotal, previousTotal };
  }, [policies]);

  const diffPct = previousTotal > 0 ? Math.round(((currentTotal - previousTotal) / previousTotal) * 100) : null;
  const fmt = (v) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground">Prêmio por Mês de Vigência</h3>
        {diffPct !== null && (
          <div className={`flex items-center gap-1 text-xs font-medium ${diffPct > 0 ? "text-secondary" : diffPct < 0 ? "text-destructive" : "text-muted-foreground"}`}>
            {diffPct > 0 ? <TrendingUp className="h-3.5 w-3.5" /> : diffPct < 0 ? <TrendingDown className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
            {diffPct > 0 ? "+" : ""}{diffPct}% vs mês anterior
          </div>
        )}
      </div>

      {chartData.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-10">Nenhuma apólice com vigência registrada</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData}>
              <XAxis dataKey="m" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip formatter={(v) => [fmt(Number(v)), "Prêmio"]} contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }} itemStyle={{ color: "#fff" }} labelStyle={{ color: "#fff" }} />
              <Bar dataKey="v" radius={[4, 4, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.key} fill={entry.isCurrent ? "hsl(122 45% 48%)" : "hsl(225 72% 37%)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center justify-between text-xs text-muted-foreground mt-2">
            <span>Mês anterior: {fmt(previousTotal)}</span>
            <span>Mês atual: {fmt(currentTotal)}</span>
          </div>
        </>
      )}
    </div>
  );
}