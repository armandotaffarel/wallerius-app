import { BellRing, Building2, ClipboardList, Coins, FileText, RefreshCcw, Target, TrendingUp } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import MasterIndicatorRow from "@/components/dashboard/executive/MasterIndicatorRow";
import { formatCount, formatPremium } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterDashboardIndicators({ kpis, opKpis, filterMonth, setFilterMonth, availableMonths, monthLabel }) {
  const qualifier = filterMonth === "todos" ? "(todos os meses)" : monthLabel(filterMonth);
  const conversion = kpis.apolices > 0 ? Math.round((kpis.apolices / (kpis.apolices + kpis.cotacoesAbertas)) * 100) : null;
  const financial = [
    { label: "Prêmio", qualifier, value: formatPremium(kpis.totalPremium), icon: TrendingUp, to: "/apolices" },
    { label: "Comissão", qualifier, value: formatPremium(kpis.totalCommission), icon: Coins, to: "/comissoes" },
    { label: "Ticket Médio Apólice", value: formatPremium(kpis.ticketMedio), icon: FileText, to: "/apolices" },
    { label: "Registros", qualifier, value: formatCount(kpis.apolices), icon: Building2, to: "/apolices" },
  ];
  const operational = [
    { label: "Cotações em Aberto", value: formatCount(kpis.cotacoesAbertas), icon: ClipboardList, to: "/cotacoes" },
    { label: "Renovações 60 dias", value: formatCount(opKpis.renovacoes60d), icon: RefreshCcw, to: "/renovacoes" },
    { label: "Tarefas Atrasadas", value: formatCount(opKpis.tarefasAtrasadas), icon: BellRing, to: "/tarefas", tone: opKpis.tarefasAtrasadas > 0 && "text-destructive" },
    { label: "Cotações × Apólices", value: conversion === null ? "—" : `${conversion}%`, icon: Target, to: "/cotacoes", percent: conversion },
  ];
  return (
    <section aria-labelledby="master-indicators-title" className="dashboard-panel overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3.5 py-2.5 sm:px-5">
        <h2 id="master-indicators-title" className="font-heading text-base font-semibold">Indicadores</h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-xs text-muted-foreground">Por início de vigência</span>
          <Select value={filterMonth} onValueChange={setFilterMonth}>
            <SelectTrigger aria-label="Mês de início de vigência" className="h-8 w-52 max-w-full border-border bg-card text-xs shadow-none"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Período: todos os meses</SelectItem>
              {availableMonths.map((m) => <SelectItem key={m} value={m}>Vigência iniciando em {monthLabel(m)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </header>
      <MasterIndicatorRow label="Indicadores Financeiros" items={financial} />
      <MasterIndicatorRow label="Indicadores Operacionais" items={operational} />
    </section>
  );
}