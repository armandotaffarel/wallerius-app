import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { getInsurerColor } from "@/lib/insurerColors";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

// Primeira data disponível (vigência > efetivação > criação), usada para associar
// o prêmio ao mês competente do negócio.
const monthKey = (item) => {
  const src = item.start_date || item.closing_coverage_start || item.effectuated_at || item.created_date;
  if (!src) return null;
  return String(src).slice(0, 7);
};

// Barras empilhadas por seguradora, mês a mês. As seguradoras fora do Top N
// agrupam-se em "Outros" para manter o gráfico legível.
export default function InsurerMonthlyChart({ policies, months = 6, topN = 6 }) {
  const { data, insurers } = useMemo(() => {
    const now = new Date();
    const cutoffDate = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
    const cutoffKey = `${cutoffDate.getFullYear()}-${String(cutoffDate.getMonth() + 1).padStart(2, "0")}`;

    const totalByInsurer = {};
    const byMonthInsurer = {};
    policies.forEach((p) => {
      const k = monthKey(p);
      if (!k || k < cutoffKey) return;
      const ins = p.insurer || "Não informado";
      totalByInsurer[ins] = (totalByInsurer[ins] || 0) + (p.premium || 0);
      if (!byMonthInsurer[k]) byMonthInsurer[k] = {};
      byMonthInsurer[k][ins] = (byMonthInsurer[k][ins] || 0) + (p.premium || 0);
    });

    const top = Object.entries(totalByInsurer).sort((a, b) => b[1] - a[1]).slice(0, topN).map(([n]) => n);
    const keys = Object.keys(byMonthInsurer).sort();
    const data = keys.map((k) => {
      const [y, m] = k.split("-");
      const row = { month: `${MONTH_LABELS[parseInt(m, 10) - 1]}/${y.slice(2)}` };
      let other = 0;
      Object.entries(byMonthInsurer[k]).forEach(([ins, v]) => {
        if (top.includes(ins)) row[ins] = v;
        else other += v;
      });
      top.forEach((ins) => { if (row[ins] === undefined) row[ins] = 0; });
      if (other > 0) row["Outros"] = other;
      return row;
    });
    const hasOthers = data.some((d) => d["Outros"] > 0);
    return { data, insurers: [...top, ...(hasOthers ? ["Outros"] : [])] };
  }, [policies, months, topN]);

  return (
    <div className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <h3 className="text-sm font-heading font-semibold text-foreground">Prêmio por Seguradora — Mês a Mês</h3>
        <span className="text-[11px] text-muted-foreground">Últimos {months} meses · empilhado por seguradora</span>
      </div>
      {data.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-16">Nenhum prêmio vinculado nos últimos {months} meses</p>
      ) : (
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} dy={6} />
            <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
            <Tooltip
              formatter={(v) => fmt(Number(v))}
              cursor={{ fill: "#f1f5f9" }}
              contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
              itemStyle={{ color: "#1f2535" }}
              labelStyle={{ color: "#64748b", fontWeight: 600 }}
            />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} iconType="circle" />
            {insurers.map((ins) => (
              <Bar key={ins} dataKey={ins} stackId="premium" fill={ins === "Outros" ? "#94a3b8" : getInsurerColor(ins)} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}