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
    // Mês local (não UTC): em BRT o toISOString já aponta para o mês seguinte nas últimas horas do dia 30/31.
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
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
    <section aria-labelledby="master-reseller-chart-title" className="dashboard-panel p-4 sm:p-5 xl:p-6">
      <header className="mb-1 border-b border-border pb-3">
        <h2 id="master-reseller-chart-title" className="font-heading text-base font-semibold leading-tight">Produção por Revenda — Mês Atual</h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          <span className="first-letter:uppercase">{currentLabel}</span><span aria-hidden="true">·</span><span>Total: <strong className="font-semibold text-foreground tabular-nums">{formatPremium(total)}</strong></span>
        </p>
      </header>
      {data.length === 0 ? <MasterChartEmpty className="min-h-60">Nenhuma apólice produzida neste mês até agora</MasterChartEmpty> : (
        <MasterHorizontalBars data={data} formatValue={formatPremium} />
      )}
    </section>
  );
}