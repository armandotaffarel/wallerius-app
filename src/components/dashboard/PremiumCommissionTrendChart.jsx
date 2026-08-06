import { useState, useMemo } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from "recharts";
import { policyCommissionValue, policyMonthKey } from "@/lib/commissionCalc";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Paleta padrão do sistema — primary (azul) para prêmio, secondary (verde) para comissão.
const BLUE = "#2563eb";
const GREEN = "#16a34a";
const CARD = "#ffffff";
const BORDER = "#e2e8f0";
const MUTED = "#64748b";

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
    <div className="bg-card border border-border rounded-lg p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-heading font-semibold text-foreground tracking-tight">Evolução de Prêmio x Comissão</h3>
          <p className="text-[11px] text-muted-foreground mt-1">Comparativo mensal em valores líquidos</p>
        </div>
        <div className="flex items-center gap-2">
          {diffPct !== null && (
            <span className={`text-xs font-medium px-2 py-0.5 rounded-md border ${diffPct >= 0 ? "text-secondary border-secondary/30 bg-secondary/10" : "text-destructive border-destructive/30 bg-destructive/10"}`}>
              {diffPct > 0 ? "▲ " : "▼ "}{Math.abs(diffPct)}% vs mês anterior
            </span>
          )}
          <div className="flex gap-0.5 bg-muted border border-border rounded-md p-0.5">
            {[3, 6, 12].map((m) => (
              <button
                key={m}
                onClick={() => setMonths(m)}
                className={`h-6 px-2.5 text-[11px] rounded font-medium transition-colors ${months === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>
      {chartData.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-10">Nenhum dado disponível ainda</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="premioGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={BLUE} stopOpacity={0.25} />
                  <stop offset="100%" stopColor={BLUE} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="comGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={GREEN} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={GREEN} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={BORDER} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="m" tick={{ fontSize: 11, fill: MUTED }} axisLine={{ stroke: BORDER }} tickLine={false} dy={6} />
              <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip
                formatter={(v, name) => [fmt(Number(v)), name === "premio" ? "Prêmio" : "Comissão"]}
                cursor={{ stroke: BLUE, strokeOpacity: 0.3, strokeWidth: 1 }}
                contentStyle={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                itemStyle={{ color: "#1f2535" }}
                labelStyle={{ color: MUTED, fontWeight: 600 }}
              />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 12 }} iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: MUTED }}>{v === "premio" ? "Prêmio" : "Comissão"}</span>} />
              <Area type="monotone" dataKey="premio" stroke={BLUE} strokeWidth={2.5} fill="url(#premioGrad)" dot={{ r: 2, fill: BLUE, strokeWidth: 0 }} activeDot={{ r: 4, fill: BLUE, stroke: CARD, strokeWidth: 1 }} />
              <Area type="monotone" dataKey="comissao" stroke={GREEN} strokeWidth={2} fill="url(#comGrad)" dot={{ r: 2, fill: GREEN, strokeWidth: 0 }} activeDot={{ r: 4, fill: GREEN, stroke: CARD, strokeWidth: 1 }} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="flex items-center justify-between text-xs mt-4 border-t border-border pt-3">
            <span className="text-muted-foreground">Prêmio no período: <span className="font-semibold text-foreground">{fmt(totalPremium)}</span></span>
            <span className="text-muted-foreground">Comissão no período: <span className="font-semibold text-secondary">{fmt(totalCommission)}</span></span>
          </div>
        </>
      )}
    </div>
  );
}