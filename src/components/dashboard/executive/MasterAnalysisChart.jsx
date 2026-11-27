import MasterChartEmpty from "@/components/dashboard/executive/MasterChartEmpty";
import MasterTimeSeries from "@/components/dashboard/executive/MasterTimeSeries";
import MasterHorizontalBars from "@/components/dashboard/executive/MasterHorizontalBars";
import { dashboardInsurerColor, formatCount, formatPremium, formatPremiumAxis, groupingLabels, metricLabels } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterAnalysisChart({ metric, groupBy, months, data, total, children }) {
  const monthly = groupBy === "mes";
  const isMoney = metric !== "apolices" && metric !== "cotacoes";
  const format = isMoney ? formatPremium : formatCount;
  const name = metricLabels[metric];
  const title = `${name} ${monthly ? "ao longo do tempo" : `por ${groupingLabels[groupBy]}`}`;

  return (
    <section aria-labelledby="master-analysis-title" className="min-w-0 space-y-5 rounded-3xl border border-border/80 bg-card p-4 sm:p-7 2xl:p-9">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">{monthly ? `Últimos ${months} meses` : `Top ${data.length}`}</p>
          <h2 id="master-analysis-title" className="mt-1 font-heading text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{title}</h2>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          Total: <strong className="font-heading text-2xl font-semibold leading-tight tracking-tight text-primary tabular-nums sm:text-3xl">{format(total)}</strong>
        </p>
      </header>
      {children}
      {data.length === 0 ? <MasterChartEmpty className="min-h-64 xl:min-h-96">Nenhum dado para os filtros selecionados</MasterChartEmpty> : monthly ? (
        <MasterTimeSeries data={data} xKey="label" label={title} formatValue={format} formatAxis={isMoney ? formatPremiumAxis : formatCount}
          series={[{ key: "value", name, color: "hsl(var(--primary))" }]} className="h-72 xl:h-[26.25rem]" />
      ) : (
        <MasterHorizontalBars data={data} formatValue={format} colorFor={groupBy === "seguradora" ? dashboardInsurerColor : undefined} />
      )}
    </section>
  );
}