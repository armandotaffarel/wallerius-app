import { useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { TrendingUp, FileText, Building2, ClipboardList, AlertTriangle } from "lucide-react";
import { normalizeRamo } from "@/lib/ramoNormalization";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import PremiumCommissionTrendChart from "./PremiumCommissionTrendChart";
import SalespersonProductivityPanel from "./SalespersonProductivityPanel";
import CommissionsBySalespersonPanel from "./CommissionsBySalespersonPanel";
import InsurerDistribution from "./InsurerDistribution";
import InsurerPremiumSummary from "./InsurerPremiumSummary";

const LINE_COLORS = ["#1B3FA0", "#4DB848", "#F59E0B", "#8B5CF6", "#64748B", "#EC4899"];
const TERMINAL_QUOTE_STATUSES = ["apolice_emitida", "negocio_efetivado", "negocio_perdido", "cancelada"];

function StatCard({ icon: Icon, label, value, sub, color = "primary" }) {
  const colors = { primary: "text-primary bg-primary/10", secondary: "text-secondary bg-secondary/10", chart3: "text-chart-3 bg-chart-3/10" };
  return (
    <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${colors[color]}`}>
        {Icon && <Icon className="h-5 w-5" />}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-heading font-bold text-foreground">{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
      </div>
    </div>);
}

export default function MasterDashboard({ data, user }) {
  const [tab, setTab] = useState("geral");

  const totalPortfolioPremium = data.policies.reduce((s, p) => s + (p.premium || 0), 0);
  const activePolicies = data.policies.filter((p) => p.status === "active").length;
  const openQuotes = data.quotes.filter((q) => !TERMINAL_QUOTE_STATUSES.includes(q.status)).length;
  const activeResellers = data.resellers.filter((r) => r.status === "active").length;

  const fmt = (v) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Ranking real de revendas, calculado a partir dos dados de apólices — visível somente para o Gestor Master
  const resellerRanking = data.resellers.map((r) => {
    const realized = data.policies.filter((p) => p.reseller_id === r.id).reduce((s, p) => s + (p.premium || 0), 0);
    return { name: r.name, city: [r.city, r.state].filter(Boolean).join("/"), target: r.monthly_target || 0, realized };
  }).sort((a, b) => b.realized - a.realized);

  // Distribuição real por ramo de seguro, calculada a partir das apólices emitidas
  const lineTotals = {};
  data.policies.forEach((p) => {
    const line = normalizeRamo(p.insurance_line);
    lineTotals[line] = (lineTotals[line] || 0) + (p.premium || 0);
  });
  const totalLinePremium = Object.values(lineTotals).reduce((s, v) => s + v, 0);
  const pieData = Object.entries(lineTotals).map(([name, value], i) => ({
    name, value: totalLinePremium > 0 ? Math.round((value / totalLinePremium) * 100) : 0, color: LINE_COLORS[i % LINE_COLORS.length]
  }));

  // Alertas automáticos reais, calculados a partir do ranking de revendas
  const alerts = [];
  resellerRanking.forEach((r) => {
    if (r.target > 0) {
      const pct = Math.round((r.realized / r.target) * 100);
      if (pct < 50) alerts.push({ msg: `${r.name} está a ${pct}% da meta mensal — intervenção necessária`, type: "critical" });
      else if (pct >= 80 && pct < 100) alerts.push({ msg: `${r.name} atingiu ${pct}% da meta — no caminho certo`, type: "info" });
    }
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Dashboard Master</h1>
        <p className="text-sm text-muted-foreground mt-1">Visão consolidada — todas as revendas</p>
      </div>

      {/* KPIs — refletem o tamanho real da operação */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Prêmio Total da Carteira" value={fmt(totalPortfolioPremium)} sub="todas as apólices" color="primary" />
        <StatCard icon={FileText} label="Apólices Ativas" value={activePolicies || data.policies.length} sub="na carteira" color="secondary" />
        <StatCard icon={ClipboardList} label="Cotações em Aberto" value={openQuotes} sub="em andamento no funil" color="chart3" />
        <StatCard icon={Building2} label="Revendas Ativas" value={activeResellers} sub="parceiros" color="primary" />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="geral">Visão Geral</TabsTrigger>
          <TabsTrigger value="comercial">Comercial</TabsTrigger>
          <TabsTrigger value="seguradoras">Seguradoras</TabsTrigger>
        </TabsList>

        <TabsContent value="geral" className="space-y-6 mt-4">
          <PremiumCommissionTrendChart policies={data.policies} commissions={data.commissions} />

          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="h-4 w-4 text-chart-3" />
              <h3 className="text-sm font-semibold text-foreground">Alertas Automáticos</h3>
            </div>
            {alerts.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">Nenhum alerta no momento</p>
            ) : (
              <div className="space-y-2">
                {alerts.map((a, i) => (
                  <div key={i} className={`text-xs px-3 py-2 rounded-lg border ${a.type === "critical" ? "bg-destructive/10 border-destructive/20 text-destructive" : a.type === "warning" ? "bg-chart-3/10 border-chart-3/20 text-chart-3" : "bg-primary/10 border-primary/20 text-primary"}`}>
                    {a.msg}
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="comercial" className="space-y-6 mt-4">
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-4">Ranking Geral de Revendas</h3>
            {resellerRanking.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">Nenhuma revenda cadastrada</p>
            ) : (
              <div className="space-y-3">
                {resellerRanking.map((r, i) => (
                  <div key={r.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-bold w-5 ${i === 0 ? "text-chart-3" : "text-muted-foreground"}`}>#{i + 1}</span>
                      <div>
                        <span className="font-medium text-foreground">{r.name}</span>
                        <span className="text-xs text-muted-foreground ml-2">{r.city}</span>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-foreground">{fmt(r.realized)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <SalespersonProductivityPanel quotes={data.quotes} />
          <CommissionsBySalespersonPanel commissions={data.commissions} />
        </TabsContent>

        <TabsContent value="seguradoras" className="space-y-6 mt-4">
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-4">Distribuição por Ramo</h3>
            {pieData.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-10">Nenhuma apólice emitida ainda</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value">
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1.5">
                  {pieData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                        <span className="text-muted-foreground">{d.name}</span>
                      </div>
                      <span className="font-medium text-foreground">{d.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <InsurerDistribution policies={data.policies} />
          <InsurerPremiumSummary policies={data.policies} />
        </TabsContent>
      </Tabs>
    </div>
  );
}