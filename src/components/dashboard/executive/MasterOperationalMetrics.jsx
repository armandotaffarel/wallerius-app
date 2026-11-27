import { Link } from "react-router-dom";
import { BellRing, ClipboardList, RefreshCcw, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCount } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterOperationalMetrics({ kpis, opKpis }) {
  const conversion = kpis.apolices > 0 ? Math.round((kpis.apolices / (kpis.apolices + kpis.cotacoesAbertas)) * 100) : null;
  const items = [
    { label: "Cotações em Aberto", value: formatCount(kpis.cotacoesAbertas), icon: ClipboardList, to: "/quotes" },
    { label: "Renovações 60 dias", value: formatCount(opKpis.renovacoes60d), icon: RefreshCcw, to: "/renewals", tone: opKpis.renovacoes60d > 0 && "text-dashboard-attention" },
    { label: "Tarefas Atrasadas", value: formatCount(opKpis.tarefasAtrasadas), icon: BellRing, to: "/tasks", tone: opKpis.tarefasAtrasadas > 0 && "text-destructive" },
    { label: "Cotações x Apólices", value: conversion === null ? "—" : `${conversion}%`, icon: Target, to: "/quotes", percent: conversion },
  ];

  return (
    <section aria-labelledby="master-ops-title" className="flex min-w-0 flex-col xl:pt-2">
      <h2 id="master-ops-title" className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">Indicadores Operacionais</h2>
      <div className="mt-4 grid flex-1 grid-cols-2 gap-x-4 gap-y-2 sm:gap-x-7">
        {items.map(({ label, value, to, icon: Icon, tone, percent }) => (
          <Link key={label} to={to} title={`Abrir ${label}`} className="block min-w-0 border-t border-border px-1 py-3 transition-colors hover:bg-muted/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-2 sm:py-4">
            <span className="flex items-start gap-2 text-xs font-medium leading-snug text-muted-foreground sm:items-center sm:text-sm">
              <Icon className={cn("mt-px size-3.5 shrink-0", tone)} aria-hidden="true" />
              {label}
            </span>
            <span className={cn("mt-2 block font-heading text-[clamp(1.85rem,3vw,2.8rem)] font-semibold leading-none tracking-tight tabular-nums", tone)}>{value}</span>
            {percent != null && <span aria-hidden="true" className="mt-3 block h-1.5 max-w-32 overflow-hidden rounded-full bg-primary/15">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
            </span>}
          </Link>
        ))}
      </div>
    </section>
  );
}