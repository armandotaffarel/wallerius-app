import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Target, TrendingUp, Gauge, AlertTriangle } from "lucide-react";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import Avatar from "@/components/central/Avatar";
import StatusPill from "@/components/central/StatusPill";
import { fmtBRL, sellerMatchesPolicy } from "@/lib/salesCentralData";
import { periodPace, fechamentoMonth, isNovoNegocio } from "@/lib/goalPeriod";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import FechamentosLista from "@/components/central/FechamentosLista";

export default function MetasTab({ base, vendedores, metrics, isVendedor, user, periodMonths }) {
  const navigate = useNavigate();

  // Negócios que compõem a meta: seguros novos efetivados no período (data do
  // fechamento, sem renovações de carteira nem endossos) — mesma base da tela Metas.
  const fechamentos = useMemo(() => {
    const months = periodMonths || [];
    if (!months.length) return [];
    return (base?.quotes || [])
      .filter((q) => q.status === "negocio_efetivado" && isNovoNegocio(q))
      .filter((q) => months.includes(fechamentoMonth(q)))
      // Sem vendedores na lista, o vendedor não deve ver a produção da equipe
      // (o master continua vendo tudo, pois a base dele não é recortada).
      .filter((q) => (!vendedores || !vendedores.length ? !isVendedor : vendedores.some((v) => sellerMatchesPolicy(q, v))))
      .map((q) => ({
        ...quoteToPolicyLike(q),
        effectuated_at: q.effectuated_at || q.closing_coverage_start || q.updated_date,
      }));
  }, [base, periodMonths, vendedores, isVendedor]);

  const teamGoal = useMemo(() => metrics.reduce((s, m) => s + m.goalValue, 0), [metrics]);
  const teamPremium = useMemo(() => metrics.reduce((s, m) => s + (m.goalPremium || 0), 0), [metrics]);
  const teamProjection = useMemo(() => metrics.reduce((s, m) => s + m.projection, 0), [metrics]);
  const achievement = teamGoal > 0 ? Math.round((teamPremium / teamGoal) * 100) : 0;
  const projAchievement = teamGoal > 0 ? Math.round((teamProjection / teamGoal) * 100) : 0;
  const gap = teamGoal - teamProjection;
  const remainingDays = periodPace(periodMonths).remaining;

  const sorted = useMemo(() => [...metrics].sort((a, b) => b.achievement - a.achievement), [metrics]);

  const myMetric = isVendedor ? metrics[0] : null;
  const myGoal = myMetric?.goalValue || 0;
  const myPremium = myMetric?.goalPremium || 0;
  const myProjection = myMetric?.projection || 0;
  const myAchievement = myGoal > 0 ? Math.round((myPremium / myGoal) * 100) : 0;
  const myGap = myGoal - myProjection;

  if (isVendedor) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SalesCentralKpi icon={Target} label="Minha Meta" value={fmtBRL(myGoal)} tone="default" sub={`${remainingDays} dias úteis restantes`} />
          <SalesCentralKpi icon={TrendingUp} label="Realizado" value={fmtBRL(myPremium)} tone="blue" sub={`${myAchievement}% da meta`} />
          <SalesCentralKpi icon={Gauge} label="Projeção" value={fmtBRL(myProjection)} tone={myAchievement >= 100 ? "green" : "orange"} sub={`${myGoal > 0 ? Math.round((myProjection / myGoal) * 100) : 0}% projetado`} />
          <SalesCentralKpi icon={AlertTriangle} label="Gap Projetado" value={fmtBRL(Math.max(myGap, 0))} tone={myGap > 0 ? "red" : "green"} sub={myGap > 0 ? "abaixo da meta" : "meta coberta"} />
        </div>

        {myMetric && (
          <div className="bg-card border border-border rounded-xl shadow-soft p-4">
            <h3 className="text-sm font-heading font-semibold mb-3">Meu Progresso</h3>
            <div className="flex items-center gap-3 mb-3">
              <Avatar name={myMetric.vendedor?.nickname || myMetric.vendedor?.full_name} email={myMetric.email} size={36} />
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium">{myMetric.vendedor?.nickname || myMetric.vendedor?.full_name || myMetric.email}</span>
                  <span className="text-xs text-muted-foreground">{fmtBRL(myPremium)} / {fmtBRL(myGoal)}</span>
                </div>
                <div className="h-3 bg-muted rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${myAchievement >= 100 ? "bg-secondary" : myAchievement >= 70 ? "bg-chart-3" : "bg-destructive"}`} style={{ width: `${Math.min(myAchievement, 100)}%` }} />
                </div>
              </div>
              <div className="text-right shrink-0 w-16">
                <p className={`text-sm font-semibold ${myAchievement >= 100 ? "text-secondary" : myAchievement >= 70 ? "text-chart-3" : "text-destructive"}`}>{myAchievement}%</p>
                <StatusPill status={myMetric.status} />
              </div>
            </div>
            <div className="p-3 bg-muted/30 rounded-lg text-xs text-muted-foreground">
              <strong>Dias úteis restantes no período:</strong> {remainingDays}. A projeção considera a média diária do período multiplicada pelos dias úteis restantes.
            </div>
          </div>
        )}

        <FechamentosLista
          policies={fechamentos}
          vendedores={vendedores}
          title="Meus fechamentos no período"
          emptyText="Você ainda não tem negócios fechados no período selecionado."
          dateKey="effectuated_at"
        />
      </div>
    );
  }

  const onTrack = metrics.filter((m) => ["acima_meta", "no_ritmo"].includes(m.status)).length;
  const atRisk = metrics.filter((m) => ["abaixo_ritmo", "atencao"].includes(m.status)).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SalesCentralKpi icon={Target} label="Meta da Equipe" value={fmtBRL(teamGoal)} tone="default" sub={`${remainingDays} dias úteis restantes`} />
        <SalesCentralKpi icon={TrendingUp} label="Realizado" value={fmtBRL(teamPremium)} tone="blue" sub={`${achievement}% da meta`} />
        <SalesCentralKpi icon={Gauge} label="Projeção" value={fmtBRL(teamProjection)} tone={projAchievement >= 100 ? "green" : "orange"} sub={`${projAchievement}% projetado`} />
        <SalesCentralKpi icon={AlertTriangle} label="Gap Projetado" value={fmtBRL(Math.max(gap, 0))} tone={gap > 0 ? "red" : "green"} sub={gap > 0 ? "abaixo da meta" : "meta coberta"} />
      </div>

      <div className="bg-card border border-border rounded-xl shadow-soft p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-heading font-semibold">Progresso da Equipe</h3>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-secondary" /> No ritmo ({onTrack})</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-chart-3" /> Atenção ({atRisk})</span>
          </div>
        </div>
        <div className="space-y-3">
          {sorted.map((m) => (
            <div key={m.email} className="flex items-center gap-3 cursor-pointer hover:bg-muted/30 -mx-2 px-2 py-1.5 rounded-lg" onClick={() => navigate(`/central-vendedores/vendedor/${encodeURIComponent(m.email)}`)}>
              <Avatar name={m.vendedor.nickname || m.vendedor.full_name} email={m.email} size={32} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium truncate">{m.vendedor.nickname || m.vendedor.full_name}</span>
                  <span className="text-xs text-muted-foreground">{fmtBRL(m.goalPremium)} / {fmtBRL(m.goalValue)}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${m.achievement >= 100 ? "bg-secondary" : m.achievement >= 70 ? "bg-chart-3" : "bg-destructive"}`} style={{ width: `${Math.min(m.achievement, 100)}%` }} />
                </div>
              </div>
              <div className="text-right shrink-0 w-16">
                <p className={`text-sm font-semibold ${m.achievement >= 100 ? "text-secondary" : m.achievement >= 70 ? "text-chart-3" : "text-destructive"}`}>{m.achievement}%</p>
                <StatusPill status={m.status} />
              </div>
            </div>
          ))}
          {sorted.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Nenhuma meta configurada para a equipe.</p>}
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl shadow-soft p-4">
        <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><Gauge className="h-4 w-4 text-primary" /> Ritmo da Meta</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <RitmoCard label="No Ritmo / Acima" count={onTrack} total={metrics.length} tone="green" />
          <RitmoCard label="Atenção" count={metrics.filter((m) => m.status === "atencao").length} total={metrics.length} tone="orange" />
          <RitmoCard label="Abaixo do Ritmo" count={metrics.filter((m) => m.status === "abaixo_ritmo").length} total={metrics.length} tone="red" />
        </div>
        <div className="mt-4 p-3 bg-muted/30 rounded-lg text-xs text-muted-foreground">
          <strong>Dias úteis restantes no período:</strong> {remainingDays}. A projeção considera a média diária do período multiplicada pelos dias úteis restantes. A meta acompanha o período selecionado (meta trimestral no mês = 1/3 do alvo).
        </div>
      </div>

      <FechamentosLista
        policies={fechamentos}
        vendedores={vendedores}
        title="Fechamentos do período — negócios e clientes fechados"
        dateKey="effectuated_at"
      />
    </div>
  );
}

function RitmoCard({ label, count, total, tone }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  const cls = { green: "text-secondary", orange: "text-chart-3", red: "text-destructive" };
  const bar = { green: "bg-secondary", orange: "bg-chart-3", red: "bg-destructive" };
  return (
    <div className="bg-muted/30 rounded-lg p-3">
      <p className="text-xs font-medium text-muted-foreground mb-1">{label}</p>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-2xl font-heading font-semibold ${cls[tone]}`}>{count}</span>
        <span className="text-xs text-muted-foreground">({pct}%)</span>
      </div>
      <div className="h-1.5 bg-background rounded-full overflow-hidden mt-2">
        <div className={`h-full rounded-full ${bar[tone]}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}