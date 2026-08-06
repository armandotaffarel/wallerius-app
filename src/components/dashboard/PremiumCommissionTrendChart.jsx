import { useState, useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { policyCommissionValue, policyMonthKey } from "@/lib/commissionCalc";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PremiumCommissionTrendChart({ policies = [] }) {
  const [months, setMonths] = useState(6);

  const chartData = useMemo(() => {
    const premiumByMonth = {};
    const commissionByMonth = {};
    policies.forEach((p) => {
      const key = policyMonthKey(p);
      if (!key) return;
      premiumByMonth[key] = (premiumByMonth[key] || 0) + (p.premium || 0);
      commissionByMonth[key] = (commissionByMonth[key] || 0) + policyCommissionValue(p);
    });
    const keys = Object.keys(premiumByMonth).sort();
    const slice = keys.slice(-months);
    return slice.map((key) => {
      const [year, month] = key.split("-");
      return { key, m: `${MONTH_LABELS[parseInt(month, 10) - 1]}/${year.slice(2)}`, premio: premiumByMonth[key] || 0, comissao: commissionByMonth[key] || 0 };
    });
  }, [policies, months]);

  const totalPremium = chartData.reduce((s, d) => s + d.premio, 0);
  const totalCommission = chartData.reduce((s, d) => s + d.comissao, 0);
  const current = chartData[chartData.length - 1];
  const previous = chartData[chartData.length - 2];
  const diffPct = current && previous && previous.premio > 0 ? Math.round(((current.premio - previous.premio) / previous.premio) * 100) : null;

  return (
    <div className="bg-white border border-slate-200/70 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,40,23,0.04)] h-full flex flex-col">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-heading font-semibold text-[#0b3320]">Evolução de Prêmio x Comissão</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">Comparativo mensal em valores líquidos</p>
        </div>
        <div className="flex items-center gap-2">
          {diffPct !== null && (
            <span className={`text-xs font-medium ${diffPct >= 0 ? "text-[#2d5a37]" : "text-destructive"}`}>
              {diffPct > 0 ? "▲ " : "▼ "}{Math.abs(diffPct)}% vs mês anterior
            </span>
          )}
          <div className="flex gap-1 bg-slate-100/70 rounded-md p-0.5">
            {[3, 6, 12].map((m) => (
              <button
                key={m}
                onClick={() => setMonths(m)}
                className={`h-6 px-2.5 text-[11px] rounded font-medium transition-colors ${months === m ? "bg-[#0b3320] text-white shadow-sm" : "text-slate-500 hover:text-[#0b3320]"}`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>
      {chartData.length === 0 ? (
        <p className="text-xs text-slate-400 text-center py-10">Nenhum dado disponível ainda</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} barGap={4}>
              <XAxis dataKey="m" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} dy={6} />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip
                formatter={(v, name) => [fmt(Number(v)), name === "premio" ? "Prêmio" : "Comissão"]}
                cursor={{ fill: "rgba(11,51,32,0.04)" }}
                contentStyle={{ background: "#0b3320", border: "1px solid #0b3320", borderRadius: 8, fontSize: 12, boxShadow: "0 4px 12px rgba(11,51,32,0.18)" }}
                itemStyle={{ color: "#fff" }}
                labelStyle={{ color: "#c8d6c8", fontWeight: 600 }}
              />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: "#475569" }}>{v === "premio" ? "Prêmio" : "Comissão"}</span>} />
              <Bar dataKey="premio" fill="#0b3320" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="comissao" fill="#b89554" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center justify-between text-xs text-slate-500 mt-3 border-t border-slate-200/70 pt-3">
            <span>Prêmio no período: <span className="font-semibold text-[#0b3320]">{fmt(totalPremium)}</span></span>
            <span>Comissão no período: <span className="font-semibold text-[#9b7a3a]">{fmt(totalCommission)}</span></span>
          </div>
        </>
      )}
    </div>
  );
}