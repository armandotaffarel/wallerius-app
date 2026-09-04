import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, FileText, Target, AlertTriangle, Trophy, ArrowUpRight, ArrowDownRight, Users, Clock, DollarSign } from "lucide-react";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import StatusPill from "@/components/central/StatusPill";
import Avatar from "@/components/central/Avatar";
import { fmtBRL } from "@/lib/salesCentralData";
import { computePriorities, computeTeamFunnel } from "@/lib/salesCentralData";

const URGENCIA_STYLES = {
  alta: "bg-destructive/10 text-destructive",
  media: "bg-chart-3/10 text-chart-3",
  baixa: "bg-muted text-muted-foreground",
};

export default function OverviewTab({ base, vendedores, metrics, teamKpis, range, periodMonths }) {
  const navigate = useNavigate();

  const priorities = useMemo(() => computePriorities(base, vendedores), [base, vendedores]);
  const funnel = useMemo(() => computeTeamFunnel(base), [base]);

  const ranking = useMemo(() =>
    [...metrics].sort((a, b) => b.premium - a.premium).slice(0, 5),
    [metrics]);

  const avgTicket = teamKpis?.closedDeals > 0 ? teamKpis.premium / teamKpis.closedDeals : 0;

  return (
    <div className="space-y-4">
      {/* KPIs consolidados */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
        <SalesCentralKpi icon={DollarSign} label="Prêmio Total" value={fmtBRL(teamKpis?.premium || 0)} tone="blue" sub={`${teamKpis?.closedDeals || 0} negócios fechados`} />
        <SalesCentralKpi icon={TrendingUp} label="Comissão Total" value={fmtBRL(teamKpis?.commission || 0)} tone="green" />
        <SalesCentralKpi icon={Target} label="Meta da Equipe" value={fmtBRL(teamKpis?.teamGoal || 0)} tone="default" sub={`${teamKpis?.achievement || 0}% atingido`} />
        <SalesCentralKpi icon={FileText} label="Cotações em Aberto" value={String(teamKpis?.openQuotes || 0)} tone="orange" sub={`Conversão ${teamKpis?.conversion || 0}%`} />
        <SalesCentralKpi icon={AlertTriangle} label="Atividades Vencidas" value={String(teamKpis?.overdueTasks || 0)} tone="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Visão da Equipe */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-soft overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h3 className="text-sm font-heading font-semibold">Visão da Equipe</h3>
            <span className="text-xs text-muted-foreground">{metrics.length} vendedores ativos</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
                  <th className="text-left font-medium px-4 py-2">Vendedor</th>
                  <th className="text-right font-medium px-3 py-2">Prêmio</th>
                  <th className="text-right font-medium px-3 py-2 hidden md:table-cell">Comissão</th>
                  <th className="text-center font-medium px-3 py-2 hidden lg:table-cell">Meta</th>
                  <th className="text-center font-medium px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {[...metrics].sort((a, b) => b.premium - a.premium).map((m) => (
                  <tr key={m.email} className="border-t border-border/60 hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/central-vendedores/vendedor/${encodeURIComponent(m.email)}`)}>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={m.vendedor.nickname || m.vendedor.full_name} email={m.email} size={32} />
                        <div className="min-w-0">
                          <p className="font-medium truncate">{m.vendedor.nickname || m.vendedor.full_name || m.email}</p>
                          <p className="text-[11px] text-muted-foreground truncate">{m.clientsCount} clientes · {m.openQuotes} cotações abertas</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium">{fmtBRL(m.premium)}</td>
                    <td className="px-3 py-2.5 text-right hidden md:table-cell text-muted-foreground">{fmtBRL(m.commission)}</td>
                    <td className="px-3 py-2.5 text-center hidden lg:table-cell">
                      {m.goalValue > 0 ? <span className={m.achievement >= 100 ? "text-secondary font-medium" : ""}>{m.achievement}%</span> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center"><StatusPill status={m.status} /></td>
                  </tr>
                ))}
                {metrics.length === 0 && (
                  <tr><td colSpan={5} className="text-center text-muted-foreground py-8 text-sm">Nenhum vendedor ativo.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ranking rápido */}
        <div className="bg-card border border-border rounded-xl shadow-soft p-4">
          <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><Trophy className="h-4 w-4 text-chart-3" /> Ranking do Período</h3>
          <div className="space-y-2.5">
            {ranking.map((m, i) => (
              <div key={m.email} className="flex items-center gap-2.5">
                <span className={`text-xs font-heading font-semibold w-5 text-center ${i === 0 ? "text-chart-3" : "text-muted-foreground"}`}>{i + 1}º</span>
                <Avatar name={m.vendedor.nickname || m.vendedor.full_name} email={m.email} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{m.vendedor.nickname || m.vendedor.full_name}</p>
                  <p className="text-[11px] text-muted-foreground">{m.closedDeals} negócios</p>
                </div>
                <span className="text-sm font-medium">{fmtBRL(m.premium)}</span>
              </div>
            ))}
            {ranking.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Sem negócios no período.</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Prioridades de Gestão */}
        <div className="bg-card border border-border rounded-xl shadow-soft overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="text-sm font-heading font-semibold flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-destructive" /> Prioridades de Gestão</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">Situações que precisam de intervenção agora</p>
          </div>
          <div className="divide-y divide-border/60 max-h-[360px] overflow-y-auto">
            {priorities.map((p, i) => (
              <div key={i} className="px-4 py-2.5 flex items-center gap-3 hover:bg-muted/30 cursor-pointer" onClick={() => p.link && navigate(p.link)}>
                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded uppercase shrink-0 ${URGENCIA_STYLES[p.urgencia]}`}>{p.urgencia}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{p.motivo}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{p.contexto} · {p.vendedor} · {p.tempo}</p>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              </div>
            ))}
            {priorities.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Nenhuma prioridade no momento. 🎉</p>}
          </div>
        </div>

        {/* Funil da Equipe */}
        <div className="bg-card border border-border rounded-xl shadow-soft p-4">
          <h3 className="text-sm font-heading font-semibold mb-3">Funil da Equipe</h3>
          <FunnelBars funnel={funnel} />
        </div>
      </div>
    </div>
  );
}

function FunnelBars({ funnel }) {
  const stages = [
    { key: "leads", label: "Leads", color: "bg-primary" },
    { key: "contacted", label: "Contatados", color: "bg-chart-4" },
    { key: "cotacoes", label: "Cotações", color: "bg-chart-3" },
    { key: "negociacao", label: "Negociação", color: "bg-chart-5" },
    { key: "fechados", label: "Fechados", color: "bg-secondary" },
  ];
  const max = Math.max(...stages.map((s) => funnel[s.key] || 0), 1);
  return (
    <div className="space-y-3">
      {stages.map((s) => {
        const val = funnel[s.key] || 0;
        const pct = (val / max) * 100;
        return (
          <div key={s.key}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-muted-foreground">{s.label}</span>
              <span className="text-sm font-semibold">{val}</span>
            </div>
            <div className="h-2.5 bg-muted rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${s.color} transition-all`} style={{ width: `${Math.max(pct, 4)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}