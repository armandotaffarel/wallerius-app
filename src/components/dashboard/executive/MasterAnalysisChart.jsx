import MasterChartEmpty from "@/components/dashboard/executive/MasterChartEmpty";
import MasterTimeSeries from "@/components/dashboard/executive/MasterTimeSeries";
import MasterHorizontalBars from "@/components/dashboard/executive/MasterHorizontalBars";
import { dashboardInsurerColor, formatCount, formatPremium, formatPremiumAxis, groupingLabels, metricLabels } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterAnalysisChart({ metric, groupBy, months, selectedMonth = "todos", data, total, children }) {
  const monthly = groupBy === "mes";
  const isMoney = metric !== "apolices" && metric !== "cotacoes";
  const format = isMoney ? formatPremium : formatCount;
  const name = metricLabels[metric];
  const title = `${name} ${monthly ? "ao longo do tempo" : `por ${groupingLabels[groupBy]}`}`;
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const highlighted = selectedMonth === "todos" || metric === "cotacoes" ? currentMonth : selectedMonth;

  return (
    <section aria-labelledby="master-analysis-title" className="dashboard-panel space-y-3.5 p-4 sm:p-5 xl:px-6">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id="master-analysis-title" className="font-heading text-lg font-semibold leading-tight tracking-tight">{title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{monthly ? `Últimos ${months} meses` : `Top ${data.length}`}</p>
        </div>
        <p className="text-xs text-muted-foreground sm:text-right">
          Total <strong className="mt-0.5 block font-heading text-xl font-semibold leading-tight text-foreground tabular-nums">{format(total)}</strong>
        </p>
      </header>
      {children}
      {data.length === 0 ? <MasterChartEmpty className="min-h-60 md:min-h-80">Nenhum dado para os filtros selecionados</MasterChartEmpty> : monthly ? (
        <MasterTimeSeries data={data} xKey="label" label={title} formatValue={format} formatAxis={isMoney ? formatPremiumAxis : formatCount}
          series={[{ key: "value", name, color: "hsl(var(--primary))" }]} activeIndex={data.findIndex((row) => row.month === highlighted)} className="md:h-80" />
      ) : (
        <MasterHorizontalBars data={data} formatValue={format} colorFor={groupBy === "seguradora" ? dashboardInsurerColor : undefined} />
      )}
    </section>
  );
}