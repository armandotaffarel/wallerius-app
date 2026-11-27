import { Filter, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatCount, formatPremium } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterDashboardHeader({ activeResellers, monthlyGoal, refreshing, onRefresh, resellerFilter }) {
  const { value, onChange, options } = resellerFilter;
  const resellerName = options.find((r) => r.id === value)?.name;
  return (
    <header>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-b border-border pb-5 md:pb-6">
        <div className="min-w-0">
          <h1 className="font-heading text-[clamp(1.8rem,2.3vw,2.5rem)] font-semibold leading-none tracking-tight">Dashboard Geral</h1>
          <p className="mt-2 text-sm text-muted-foreground">Visão consolidada — {resellerName || "todas as revendas"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 sm:gap-x-7">
          <dl className="flex flex-wrap items-start gap-x-5 gap-y-2 sm:gap-x-7">
            <div>
              <dt className="text-xs text-muted-foreground">Revendas ativas</dt>
              <dd className="mt-0.5 font-heading text-xl font-semibold tabular-nums">{formatCount(activeResellers)}</dd>
            </div>
            <div className="border-l border-border pl-5 sm:pl-7">
              <dt className="text-xs text-muted-foreground">Meta mensal (todas)</dt>
              <dd className="mt-0.5 font-heading text-xl font-semibold tabular-nums">{formatPremium(monthlyGoal)}</dd>
            </div>
          </dl>
          <Button type="button" onClick={onRefresh} disabled={refreshing} title="Atualizar dados do dashboard" className="h-10 px-4">
            <RotateCw className={cn(refreshing && "motion-safe:animate-spin")} aria-hidden="true" />
            {refreshing ? "Atualizando" : "Atualizar"}
          </Button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><Filter className="size-3.5" aria-hidden="true" /> Revenda</span>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger aria-label="Revenda" className="w-60 max-w-full bg-card shadow-none"><SelectValue /></SelectTrigger>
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