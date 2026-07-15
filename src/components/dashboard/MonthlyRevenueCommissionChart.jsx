import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export default function MonthlyRevenueCommissionChart({ policies, commissions }) {
  const chartData = useMemo(() => {
    const premiumByMonth = {};
    (policies || []).forEach((p) => {
      if (!p.start_date) return;
      const key = p.start_date.slice(0, 7);
      premiumByMonth[key] = (premiumByMonth[key] || 0) + (p.premium || 0);
    });

    const commissionByMonth = {};
    (commissions || []).forEach((c) => {
      const key = c.month_reference || (c.created_date ? c.created_date.slice(0, 7) : null);
      if (!key) return;
      commissionByMonth[key] = (commissionByMonth[key] || 0) + (c.commission_value || 0);
    });

    const keys = Array.from(new Set([...Object.keys(premiumByMonth), ...Object.keys(commissionByMonth)])).sort();
    const last6 = keys.slice(-6);

    return last6.map((key) => {
      const [year, month] = key.split("-");
      return {
        key,
        m: `${MONTH_LABELS[parseInt(month, 10) - 1]}/${year.slice(2)}`,
        premio: premiumByMonth[key] || 0,
        comissao: commissionByMonth[key] || 0,
      };
    });
  }, [policies, commissions]);

  const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const totalPremium = chartData.reduce((s, d) => s + d.premio, 0);
  const totalCommission = chartData.reduce((s, d) => s + d.comissao, 0);

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">Prêmio x Comissão Projetada — por Mês</h3>

      {chartData.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-10">Nenhum dado disponível ainda</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData}>
              <XAxis dataKey="m" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip
                formatter={(v, name) => [fmt(Number(v)), name === "premio" ? "Prêmio" : "Comissão Projetada"]}
                contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }}
                itemStyle={{ color: "#fff" }}
                labelStyle={{ color: "#fff" }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} formatter={(value) => (value === "premio" ? "Prêmio" : "Comissão Projetada")} />
              <Bar dataKey="premio" fill="hsl(225 72% 37%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="comissao" fill="hsl(122 45% 48%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center justify-between text-xs text-muted-foreground mt-3 border-t border-border pt-3">
            <span>Prêmio total (período): <span className="font-semibold text-foreground">{fmt(totalPremium)}</span></span>
            <span>Comissão projetada total: <span className="font-semibold text-foreground">{fmt(totalCommission)}</span></span>
          </div>
        </>
      )}
    </div>
  );
}