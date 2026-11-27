import { useMemo } from "react";
import MasterChartEmpty from "@/components/dashboard/executive/MasterChartEmpty";
import MasterTimeSeries from "@/components/dashboard/executive/MasterTimeSeries";
import { dashboardInsurerColor, formatPremiumAxis } from "@/components/dashboard/executive/dashboardPresentation";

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

  const title = "Prêmio por Seguradora — Mês a Mês";
  const series = insurers.map((name) => ({ key: name, name, color: dashboardInsurerColor(name) }));
  return (
    <section aria-labelledby="master-insurer-chart-title" className="min-w-0 border-t border-border pt-5 sm:pt-7">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="master-insurer-chart-title" className="font-heading text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{title}</h2>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Últimos {months} meses · empilhado por seguradora</p>
        </div>
        {series.length > 0 && <ul aria-label="Legenda de seguradoras" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {series.map(({ name, color }) => <li key={name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />{name}
          </li>)}
        </ul>}
      </header>
      {data.length === 0 ? <MasterChartEmpty className="min-h-64">Nenhum prêmio vinculado nos últimos {months} meses</MasterChartEmpty> : (
        <MasterTimeSeries data={data} xKey="month" series={series} label={title} formatValue={fmt} formatAxis={formatPremiumAxis} stacked className="h-72 xl:h-[22.5rem]" />
      )}
    </section>
  );
}