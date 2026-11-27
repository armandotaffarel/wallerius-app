import { useMemo } from "react";
import MasterChartEmpty from "@/components/dashboard/executive/MasterChartEmpty";
import MasterHorizontalBars from "@/components/dashboard/executive/MasterHorizontalBars";
import { formatPremium } from "@/components/dashboard/executive/dashboardPresentation";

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
    <section aria-labelledby="master-reseller-chart-title" className="min-w-0 rounded-3xl border border-border/80 bg-card p-4 sm:p-6 2xl:p-8">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">{currentLabel}</p>
          <h2 id="master-reseller-chart-title" className="mt-1 font-heading text-xl font-semibold leading-tight tracking-tight sm:text-2xl">Produção por Revenda — Mês Atual</h2>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          Total: <strong className="font-heading text-2xl font-semibold leading-tight tracking-tight tabular-nums">{formatPremium(total)}</strong>
        </p>
      </header>
      {data.length === 0 ? <MasterChartEmpty>Nenhuma apólice produzida neste mês até agora</MasterChartEmpty> : (
        <MasterHorizontalBars data={data} formatValue={formatPremium} />
      )}
    </section>
  );
}