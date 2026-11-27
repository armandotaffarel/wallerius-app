import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { metricLabels } from "@/components/dashboard/executive/dashboardPresentation";

const groups = [["mes", "Por Mês"], ["seguradora", "Por Seguradora"], ["ramo", "Por Ramo"], ["vendedor", "Por Vendedor"], ["revenda", "Por Revenda"]];

export default function MasterAnalysisFilters({ metric, setMetric, groupBy, setGroupBy, months, setMonths, filterInsurer, setFilterInsurer, filterRamo, setFilterRamo, availableInsurers, availableRamos, onClear }) {
  const selects = [
    ["Métrica", metric, setMetric, Object.entries(metricLabels)],
    ["Agrupamento", groupBy, setGroupBy, groups],
    ["Seguradora", filterInsurer, setFilterInsurer, [["todas", "Seguradora: Todas"], ...availableInsurers.map((v) => [v, v])]],
    ["Ramo", filterRamo, setFilterRamo, [["todos", "Ramo: Todos"], ...availableRamos.map((v) => [v, v])]],
  ];
  return (
    <div role="group" aria-label="Filtros do gráfico" className="grid grid-cols-2 items-end gap-3 border-b border-border pb-3.5 sm:flex sm:flex-wrap sm:gap-x-3">
      {selects.map(([label, value, onChange, options], index) => (
        <div key={label} className="min-w-0 space-y-1 sm:w-36 lg:w-40">
          <span className="block text-xs font-medium text-muted-foreground">{label}</span>
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger aria-label={label} className={cn("h-9 w-full border-border bg-card px-2.5 text-xs shadow-none", index >= 2 && value !== options[0][0] && "border-primary/25 bg-primary/5 text-primary")}><SelectValue /></SelectTrigger>
            <SelectContent>{options.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      ))}
      {groupBy === "mes" && (
        <div className="space-y-1">
          <span className="block text-xs font-medium text-muted-foreground">Janela do gráfico</span>
          <div role="group" aria-label="Janela do gráfico" className="inline-flex h-9 items-stretch gap-px rounded-md border border-border bg-muted p-0.5">
            {[3, 6, 12].map((m) => (
              <button key={m} type="button" aria-pressed={m === months} aria-label={`Últimos ${m} meses`} onClick={() => setMonths(m)}
                className={cn("rounded px-2.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", m === months ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {m}m
              </button>
            ))}
          </div>
        </div>
      )}
      {onClear && <Button type="button" size="sm" variant="ghost" className="h-9 justify-self-start text-primary" onClick={onClear}><X /> Limpar</Button>}
    </div>
  );
}