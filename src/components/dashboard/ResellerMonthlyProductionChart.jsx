import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { Building2 } from "lucide-react";

const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const BAR_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#64748b"];

// Chave de mês YYYY-MM (mesma lógica do dashboard para consistência)
const monthKey = (item) => {
  const src = item.start_date || item.closing_coverage_start || item.effectuated_at || item.created_date;
  if (!src) return null;
  return String(src).slice(0, 7);
};

export default function ResellerMonthlyProductionChart({ policies, resellers }) {
  const data = useMemo(() => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const groups = {};
    policies.forEach((p) => {
      if (monthKey(p) !== currentMonth) return;
      const r = resellers.find((r) => r.id === p.reseller_id);
      const name = r?.name || "Sem revenda";
      groups[name] = (groups[name] || 0) + (p.premium || 0);
    });
    return Object.entries(groups)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [policies, resellers]);

  const total = data.reduce((s, d) => s + d.value, 0);
  const currentLabel = new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-heading font-semibold text-foreground">Produção por Revenda — Mês Atual</h3>
        </div>
        <span className="text-[11px] text-muted-foreground capitalize">
          {currentLabel} · Total: <span className="font-semibold text-foreground">{fmt(total)}</span>
        </span>
      </div>
      {data.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-16">Nenhuma apólice produzida neste mês até agora</p>
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(220, data.length * 36)}>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
            <YAxis type="category" dataKey="label" width={170} tick={{ fontSize: 11, fill: "#1f2535" }} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(v) => [fmt(Number(v)), "Prêmio produzido"]}
              cursor={{ fill: "#f1f5f9" }}
              contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
              itemStyle={{ color: "#1f2535" }}
              labelStyle={{ color: "#64748b", fontWeight: 600 }}
            />
            <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20}>
              {data.map((entry, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}