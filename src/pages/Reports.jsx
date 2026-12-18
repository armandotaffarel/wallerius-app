import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Download, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { exportToCsv } from "@/lib/exportCsv";
import CommissionsReportTab from "../components/reports/CommissionsReportTab";
import ClosedQuotesReportTab from "../components/reports/ClosedQuotesReportTab";
import MonthlyResellerSummaryTab from "../components/reports/MonthlyResellerSummaryTab";
import ImportedNegotiationsReportTab from "../components/reports/ImportedNegotiationsReportTab";
import ProductivityReportTab from "../components/reports/ProductivityReportTab";
import OverviewBySellerTab from "../components/reports/OverviewBySellerTab";
import FullReportExportButton from "../components/reports/FullReportExportButton";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { afterReset } from "@/lib/reportsDataFilters";
import { createProductionFilter } from "@/lib/productionEligibility";
import { indexMovementsByPolicy, applyMovementsToPolicies } from "@/lib/policyMovementEnricher";

const TABS = ["Visão Geral", "Produção", "Produtividade", "Comissões", "Cotações Fechadas", "Funil de Vendas", "Revendas", "Renovações em Risco", "Resumo Mensal", "Negociações Importadas"];

const MONTH_NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-3 text-xs shadow-xl">
      <p className="font-semibold mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  );
};

export default function Reports() {
  const { userRole } = useOutletContext();
  const [tab, setTab] = useState(TABS[0]);
  const [period, setPeriod] = useState("12");
  const [policies, setPolicies] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [resellers, setResellers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [movements, setMovements] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [closedSalesperson, setClosedSalesperson] = useState("todos");
  const [closedPeriod, setClosedPeriod] = useState("12");

  useEffect(() => {
    base44.entities.Policy.list("-created_date", 1000).then(list => setPolicies(list.filter(afterReset))).catch(() => {});
    base44.entities.Quote.list("-negotiation_closed_at", 500).then(list => setQuotes(list.filter(afterReset))).catch(() => {});
    base44.entities.CRMOpportunity.list("-created_date", 500).then(list => setOpportunities(list.filter(afterReset))).catch(() => {});
    base44.entities.Reseller.list().then(setResellers).catch(() => {});
    base44.entities.Task.list("-updated_date", 500).then(setTasks).catch(() => {});
    base44.entities.PolicyMovement.list("-created_date", 2000).then((list) => setMovements(list || [])).catch(() => {});
    base44.entities.User.list().then(users => setUserMap(Object.fromEntries(users.map(u => [u.email, u.nickname || u.display_name || u.full_name])))).catch(() => {});
  }, []);

  // Movimentações pós-emissão (endossos, cancelamentos, estornos) aplicadas
  // algebricamente sobre prêmio/comissão/status — sem isso, relatórios financeiros
  // continuavam mostrando valores originais mesmo após um cancelamento/endosso.
  const movementsByPolicy = useMemo(() => indexMovementsByPolicy(movements), [movements]);
  const countsAsProduction = useMemo(() => createProductionFilter(movements, policies), [movements, policies]);
  const productionQuotes = useMemo(() => quotes.filter(countsAsProduction), [quotes, countsAsProduction]);

  // Negócios fechados diretamente (status "negocio_efetivado") nunca geram um registro em Policy —
  // sem isso, ficariam de fora de todos os relatórios financeiros baseados em apólices.
  const allPolicies = useMemo(() => {
    const effectuated = quotes.filter((q) => q.status === "negocio_efetivado").map(quoteToPolicyLike);
    return applyMovementsToPolicies([...policies, ...effectuated], movementsByPolicy).filter(countsAsProduction);
  }, [policies, quotes, movementsByPolicy, countsAsProduction]);

  const upcomingRenewals = useMemo(() => {
    const now = new Date();
    return policies.filter(p => {
      if (!p.end_date || p.status !== "active") return false;
      const days = Math.ceil((new Date(p.end_date) - now) / (1000 * 60 * 60 * 24));
      return days <= 60 && days >= 0;
    });
  }, [policies]);

  const monthlyData = useMemo(() => {
    const months = parseInt(period);
    const list = [];
    const now = new Date();
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      list.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, m: `${MONTH_NAMES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}` });
    }
    const premiumByMonth = {};
    allPolicies.forEach(p => {
      if (!p.start_date) return;
      const key = p.start_date.slice(0, 7);
      premiumByMonth[key] = (premiumByMonth[key] || 0) + (p.premium || 0);
    });
    const commissionByMonth = {};
    allPolicies.forEach(p => {
      if (!p.start_date) return;
      const key = p.start_date.slice(0, 7);
      const net = p.net_premium || p.premium || 0;
      commissionByMonth[key] = (commissionByMonth[key] || 0) + net * ((p.commission_rate || 0) / 100);
    });
    return list.map(({ key, m }) => ({ key, m, premium: premiumByMonth[key] || 0, commission: commissionByMonth[key] || 0 }));
  }, [allPolicies, period]);

  const totalPremium = monthlyData.reduce((s, d) => s + d.premium, 0);
  const totalCommission = monthlyData.reduce((s, d) => s + d.commission, 0);

  // Restringe comissões e fechamentos ao mesmo período selecionado no topo da página,
  // para que "Visão Geral" e "Comissões" mostrem a produção real de cada vendedor no período.
  const periodMonthKeys = useMemo(() => new Set(monthlyData.map(d => d.key)), [monthlyData]);
  const periodPolicies = useMemo(
    () => allPolicies.filter(p => p.start_date && periodMonthKeys.has(p.start_date.slice(0, 7))),
    [allPolicies, periodMonthKeys]
  );

  const funnelData = useMemo(() => {
    const stages = [
      { stage: "Leads", key: "lead", color: "hsl(225 72% 37%)" },
      { stage: "Contato", key: "contact", color: "hsl(225 72% 45%)" },
      { stage: "Proposta", key: "proposal", color: "hsl(38 92% 50%)" },
      { stage: "Negociação", key: "negotiation", color: "hsl(280 65% 60%)" },
      { stage: "Fechado", key: "won", color: "hsl(116 47% 52%)" },
    ];
    return stages.map(s => ({
      ...s,
      count: opportunities.filter(o => o.stage === s.key).length,
    }));
  }, [opportunities]);

  const conversionRate = funnelData[0]?.count > 0
    ? Math.round((funnelData.find(f => f.stage === "Fechado").count / funnelData[0].count) * 100)
    : 0;

  const handleExportProduction = () => {
    const rows = monthlyData.map(d => ({
      "Mês": d.m,
      "Prêmio": d.premium,
      "Comissão": d.commission,
    }));
    exportToCsv(`producao_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  const resellerData = useMemo(() => {
    const totals = {};
    allPolicies.forEach(p => {
      if (!p.reseller_id) return;
      totals[p.reseller_id] = (totals[p.reseller_id] || 0) + (p.premium || 0);
    });
    return Object.entries(totals)
      .map(([id, premium]) => ({ name: resellers.find(r => r.id === id)?.name || "Revenda", premium }))
      .sort((a, b) => b.premium - a.premium)
      .slice(0, 8);
  }, [allPolicies, resellers]);

  if (userRole !== "master") {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-heading font-semibold text-foreground">Acesso restrito</h2>
        <p className="text-sm text-muted-foreground mt-1">A aba de Relatórios é exclusiva para o gerente master.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Relatórios</h1>
          <p className="text-sm text-muted-foreground mt-1">Análise completa do desempenho comercial</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-36 bg-muted/50 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="3">Últimos 3 meses</SelectItem>
              <SelectItem value="6">Últimos 6 meses</SelectItem>
              <SelectItem value="12">Últimos 12 meses</SelectItem>
            </SelectContent>
          </Select>
          <FullReportExportButton userRole={userRole} />
          <Button variant="outline" size="sm" onClick={handleExportProduction} disabled={monthlyData.every(d => !d.premium && !d.commission)}>
            <Download className="h-4 w-4 mr-2" />Exportar
          </Button>
        </div>
      </div>

      {/* KPIs do período */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Prêmio no Período", value: fmt(totalPremium) },
          { label: "Comissões Geradas", value: fmt(totalCommission) },
          { label: "Taxa de Conversão", value: `${conversionRate}%` },
          { label: "Renovações em Risco", value: upcomingRenewals.length },
        ].map(k => (
          <div key={k.label} className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground">{k.label}</p>
            <p className="text-xl font-heading font-bold text-foreground mt-1">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${tab === t ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:border-primary/40"}`}>{t}</button>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl p-5">
        {tab === "Produção" && (
          <div>
            <h3 className="text-sm font-semibold mb-4">Prêmio Emitido vs Comissão — {period} meses</h3>
            {totalPremium === 0 && totalCommission === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma produção registrada no período</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 35% 18%)" />
                  <XAxis dataKey="m" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={v => `${v/1000}k`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="premium" name="Prêmio" fill="hsl(225 72% 37%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="commission" name="Comissão" fill="hsl(116 47% 52%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        )}

        {tab === "Visão Geral" && <OverviewBySellerTab quotes={productionQuotes} tasks={tasks} userMap={userMap} policies={periodPolicies} periodLabel={`Últimos ${period} meses`} />}

        {tab === "Produtividade" && <ProductivityReportTab quotes={productionQuotes} />}

        {tab === "Comissões" && <CommissionsReportTab policies={periodPolicies} resellers={resellers} periodLabel={`Últimos ${period} meses`} />}

        {tab === "Cotações Fechadas" && (
          <ClosedQuotesReportTab
            quotes={productionQuotes}
            salesperson={closedSalesperson}
            onSalespersonChange={setClosedSalesperson}
            period={closedPeriod}
            onPeriodChange={setClosedPeriod}
          />
        )}

        {tab === "Funil de Vendas" && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">Funil de Conversão</h3>
              <span className="text-xs text-muted-foreground">Conversão final: {conversionRate}%</span>
            </div>
            {opportunities.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma oportunidade registrada ainda</p>
            ) : (
              <div className="space-y-2 max-w-lg mx-auto">
                {funnelData.map((f) => {
                  const width = funnelData[0].count > 0 ? Math.round((f.count / funnelData[0].count) * 100) : 0;
                  return (
                    <div key={f.stage}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-foreground font-medium">{f.stage}</span>
                        <span className="text-muted-foreground">{f.count} oportunidades</span>
                      </div>
                      <div className="h-10 bg-muted rounded-lg overflow-hidden flex items-center">
                        <div className="h-full rounded-lg flex items-center justify-end pr-3 transition-all" style={{ width: `${width}%`, background: f.color }}>
                          <span className="text-xs font-bold text-white">{width}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === "Revendas" && (
          <div>
            <h3 className="text-sm font-semibold mb-4">Produção por Revenda</h3>
            {resellerData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma produção registrada por revenda</p>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={resellerData} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={v => `R$ ${v/1000}k`} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "hsl(215 20% 65%)" }} axisLine={false} tickLine={false} width={120} />
                  <Tooltip formatter={v => [fmt(v), "Prêmio"]} contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="premium" fill="hsl(225 72% 37%)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        )}

        {tab === "Resumo Mensal" && (
          <MonthlyResellerSummaryTab policies={allPolicies} resellers={resellers} />
        )}

        {tab === "Negociações Importadas" && (
          <ImportedNegotiationsReportTab policies={policies.filter(countsAsProduction)} resellers={resellers} />
        )}

        {tab === "Renovações em Risco" && (
          <div>
            <h3 className="text-sm font-semibold mb-4">Apólices a Vencer nos próximos 60 dias</h3>
            {upcomingRenewals.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma renovação em risco no momento</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                      <th className="text-left py-2 px-3">Apólice</th>
                      <th className="text-left py-2 px-3">Cliente</th>
                      <th className="text-left py-2 px-3">Vencimento</th>
                      <th className="text-right py-2 px-3">Prêmio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {upcomingRenewals.map(p => (
                      <tr key={p.id} className="border-b border-border/50">
                        <td className="py-2.5 px-3 font-mono text-xs">{p.policy_number}</td>
                        <td className="py-2.5 px-3">{p.client_name}</td>
                        <td className="py-2.5 px-3 text-destructive">{new Date(p.end_date).toLocaleDateString("pt-BR")}</td>
                        <td className="py-2.5 px-3 text-right">{fmt(p.premium)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}