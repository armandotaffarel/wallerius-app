import { Filter, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatCount, formatPremium } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterDashboardHeader({ activeResellers, monthlyGoal, refreshing, onRefresh, resellerFilter }) {
  const { value, onChange, options } = resellerFilter;
  const resellerName = options.find((r) => r.id === value)?.name;
  return (
    <header className="space-y-3.5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-4 lg:flex lg:gap-x-6">
        <div className="min-w-0 lg:mr-auto">
          <h1 className="font-heading text-2xl font-semibold leading-tight tracking-tight lg:text-[1.75rem]">Dashboard Geral</h1>
          <p className="mt-1 text-sm text-muted-foreground">Visão consolidada — {resellerName || "todas as revendas"}</p>
        </div>
        <dl className="col-span-2 row-start-2 flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-5">
          <div>
            <dt className="text-xs text-muted-foreground">Revendas ativas</dt>
            <dd className="mt-0.5 font-heading text-base font-semibold leading-none tabular-nums">{formatCount(activeResellers)}</dd>
          </div>
          <div className="border-l border-border pl-4 sm:pl-5">
            <dt className="text-xs text-muted-foreground">Meta mensal (todas)</dt>
            <dd className="mt-0.5 font-heading text-base font-semibold leading-none tabular-nums">{formatPremium(monthlyGoal)}</dd>
          </div>
        </dl>
        <Button type="button" onClick={onRefresh} disabled={refreshing} title="Atualizar dados do dashboard" className="col-start-2 row-start-1 h-10 px-3.5" aria-busy={refreshing}>
          <RotateCw className={cn(refreshing && "motion-safe:animate-spin")} aria-hidden="true" />
          {refreshing ? "Atualizando" : "Atualizar"}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Filter className="size-3.5" aria-hidden="true" /> Revenda</span>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger aria-label="Revenda" className="h-9 w-full max-w-full border-border bg-card shadow-none sm:w-72"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas as revendas</SelectItem>
            {options.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        {value !== "todos" && <Button type="button" variant="ghost" size="sm" className="text-primary" onClick={() => onChange("todos")}><X /> Limpar filtros</Button>}
      </div>
    </header>
  );
}