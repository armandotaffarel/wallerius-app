import { useState, useMemo } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from "recharts";
import { policyCommissionValue, policyMonthKey } from "@/lib/commissionCalc";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Paleta Executivo Escuro Premium — dourado como acento único.
const GOLD = "#c5a059";
const SILVER = "#a0a0a0";
const BG = "#1a1d21";
const BORDER = "#2c3035";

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
    <div className="bg-[#1a1d21] border border-[#2c3035] rounded-lg p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-heading font-semibold text-white tracking-tight">Evolução de Prêmio x Comissão</h3>
          <p className="text-[11px] text-[#6e7177] mt-1">Comparativo mensal em valores líquidos</p>
        </div>
        <div className="flex items-center gap-2">
          {diffPct !== null && (
            <span className={`text-xs font-medium px-2 py-0.5 rounded-md border ${diffPct >= 0 ? "text-[#c5a059] border-[#c5a059]/30 bg-[#c5a059]/8" : "text-red-400 border-red-500/30 bg-red-500/8"}`}>
              {diffPct > 0 ? "▲ " : "▼ "}{Math.abs(diffPct)}% vs mês anterior
            </span>
          )}
          <div className="flex gap-0.5 bg-[#121418] border border-[#2c3035] rounded-md p-0.5">
            {[3, 6, 12].map((m) => (
              <button
                key={m}
                onClick={() => setMonths(m)}
                className={`h-6 px-2.5 text-[11px] rounded font-medium transition-colors ${months === m ? "bg-[#c5a059] text-[#121418]" : "text-[#a0a0a0] hover:text-white"}`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>
      {chartData.length === 0 ? (
        <p className="text-xs text-[#6e7177] text-center py-10">Nenhum dado disponível ainda</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="premioGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={GOLD} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={GOLD} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="comGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SILVER} stopOpacity={0.15} />
                  <stop offset="100%" stopColor={SILVER} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={BORDER} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="m" tick={{ fontSize: 11, fill: "#6e7177" }} axisLine={{ stroke: BORDER }} tickLine={false} dy={6} />
              <YAxis tick={{ fontSize: 11, fill: "#6e7177" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip
                formatter={(v, name) => [fmt(Number(v)), name === "premio" ? "Prêmio" : "Comissão"]}
                cursor={{ stroke: GOLD, strokeOpacity: 0.3, strokeWidth: 1 }}
                contentStyle={{ background: BG, border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 12, boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}
                itemStyle={{ color: "#fff" }}
                labelStyle={{ color: "#a0a0a0", fontWeight: 600 }}
              />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 12 }} iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: "#a0a0a0" }}>{v === "premio" ? "Prêmio" : "Comissão"}</span>} />
              <Area type="monotone" dataKey="premio" stroke={GOLD} strokeWidth={2.5} fill="url(#premioGrad)" dot={{ r: 2, fill: GOLD, strokeWidth: 0 }} activeDot={{ r: 4, fill: GOLD, stroke: BG, strokeWidth: 1 }} />
              <Area type="monotone" dataKey="comissao" stroke={SILVER} strokeWidth={2} fill="url(#comGrad)" dot={{ r: 2, fill: SILVER, strokeWidth: 0 }} activeDot={{ r: 4, fill: SILVER, stroke: BG, strokeWidth: 1 }} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="flex items-center justify-between text-xs mt-4 border-t border-[#2c3035] pt-3">
            <span className="text-[#a0a0a0]">Prêmio no período: <span className="font-semibold text-white">{fmt(totalPremium)}</span></span>
            <span className="text-[#a0a0a0]">Comissão no período: <span className="font-semibold text-[#c5a059]">{fmt(totalCommission)}</span></span>
          </div>
        </>
      )}
    </div>
  );
}