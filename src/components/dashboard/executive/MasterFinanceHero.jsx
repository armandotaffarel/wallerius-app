import { Link } from "react-router-dom";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCount, formatPremium } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterFinanceHero({ kpis, filterMonth, setFilterMonth, availableMonths, monthLabel }) {
  const period = filterMonth === "todos" ? " (todos os meses)" : ` ${monthLabel(filterMonth)}`;
  const items = [
    { label: `Comissão${period}`, value: formatPremium(kpis.totalCommission), to: "/commissions" },
    { label: "Ticket Médio Apólice", value: formatPremium(kpis.ticketMedio), to: "/policies" },
    { label: `Registros${period}`, value: formatCount(kpis.apolices), to: "/policies" },
  ];

  return (
    <section aria-labelledby="master-finance-title" className="min-w-0 rounded-3xl bg-dashboard-hero bg-[radial-gradient(ellipse_at_top_right,hsl(var(--primary)/.19),transparent_68%)] p-5 text-dashboard-hero-foreground [container-type:inline-size] sm:p-7 2xl:p-9">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h2 id="master-finance-title" className="text-xs font-semibold uppercase tracking-[0.1em]">Indicadores Financeiros</h2>
          <p className="mt-1 text-xs text-dashboard-hero-foreground/75">Por início de vigência</p>
        </div>
        <Select value={filterMonth} onValueChange={setFilterMonth}>
          <SelectTrigger aria-label="Mês de início de vigência" className="w-[13.5rem] max-w-full border-dashboard-hero-foreground/25 bg-dashboard-hero-foreground/10 text-xs shadow-none focus:ring-dashboard-hero-foreground"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Período: todos os meses</SelectItem>
            {availableMonths.map((m) => <SelectItem key={m} value={m}>Vigência iniciando em {monthLabel(m)}</SelectItem>)}
          </SelectContent>
        </Select>
      </header>
      <Link to="/policies" title="Abrir apólices" className="mt-6 block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dashboard-hero-foreground/70 sm:mt-8">
        <span className="block text-sm font-medium text-dashboard-hero-foreground/85">Prêmio{period}</span>
        <span className="mt-1 flex flex-wrap items-baseline gap-x-[0.17em] font-heading text-[clamp(1.6rem,10.5cqw,5.5rem)] font-semibold leading-[1.02] tracking-[-0.045em] tabular-nums">
          <span className="text-[0.44em] tracking-normal text-dashboard-hero-foreground/75">R$</span>
          <span className="min-w-0 break-words">{formatPremium(kpis.totalPremium).slice(3)}</span>
        </span>
      </Link>
      <div className="mt-6 grid divide-y divide-dashboard-hero-foreground/20 border-t border-dashboard-hero-foreground/20 pt-1 sm:mt-8 sm:grid-cols-[1fr_1fr_.85fr] sm:divide-x sm:divide-y-0 sm:pt-4">
        {items.map(({ label, value, to }) => (
          <Link key={label} to={to} title={`Abrir ${label}`} className="min-w-0 px-0 py-2.5 outline-offset-2 hover:bg-dashboard-hero-foreground/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-dashboard-hero-foreground/70 sm:px-3 sm:py-1 sm:first:pl-0 sm:last:pr-0 2xl:px-5">
            <span className="block text-xs leading-snug text-dashboard-hero-foreground/75">{label}</span>
            <span className="mt-1 block break-words font-heading text-[clamp(1rem,3.35cqw,2rem)] font-semibold leading-tight tracking-tight tabular-nums">{value}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}