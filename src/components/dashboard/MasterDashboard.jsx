import { useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { TrendingUp, FileText, Building2, ClipboardList, AlertTriangle, Trophy } from "lucide-react";
import { normalizeRamo } from "@/lib/ramoNormalization";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import MasterStatCard from "./MasterStatCard";
import PremiumCommissionTrendChart from "./PremiumCommissionTrendChart";
import SalespersonProductivityPanel from "./SalespersonProductivityPanel";
import CommissionsBySalespersonPanel from "./CommissionsBySalespersonPanel";
import InsurerDistribution from "./InsurerDistribution";
import InsurerPremiumSummary from "./InsurerPremiumSummary";

// Paleta padrão do sistema — tokens chart-1..5 do tailwind.config.js em hex equivalente.
const LINE_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#64748b"];
const TERMINAL_QUOTE_STATUSES = ["apolice_emitida", "negocio_efetivado", "negocio_perdido", "cancelada"];

export default function MasterDashboard({ data, allResellersData, user }) {
  const [tab, setTab] = useState("geral");

  // === Cálculos preservados — mesma lógica/consulta do dashboard anterior ===
  const totalPortfolioPremium = data.policies.reduce((s, p) => s + (p.premium || 0), 0);
  const activePolicies = data.policies.filter((p) => p.status === "active").length;
  const openQuotes = data.quotes.filter((q) => !TERMINAL_QUOTE_STATUSES.includes(q.status)).length;
  const activeResellers = data.resellers.filter((r) => r.status === "active").length;

  const fmt = (v) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Ranking real de revendas — sempre a partir de todas as revendas (allResellersData).
  const rankingSource = allResellersData || data;
  const resellerRanking = rankingSource.resellers.map((r) => {
    const realized = rankingSource.policies.filter((p) => p.reseller_id === r.id).reduce((s, p) => s + (p.premium || 0), 0);
    return { name: r.name, city: [r.city, r.state].filter(Boolean).join("/"), target: r.monthly_target || 0, realized };
  }).sort((a, b) => b.realized - a.realized);

  // Distribuição por ramo — mesma lógica anterior.
  const lineTotals = {};
  data.policies.forEach((p) => {
    const line = normalizeRamo(p.insurance_line);
    lineTotals[line] = (lineTotals[line] || 0) + (p.premium || 0);
  });
  const totalLinePremium = Object.values(lineTotals).reduce((s, v) => s + v, 0);
  const pieData = Object.entries(lineTotals).map(([name, value], i) => ({
    name,
    value: totalLinePremium > 0 ? Math.round((value / totalLinePremium) * 100) : 0,
    color: LINE_COLORS[i % LINE_COLORS.length],
  }));

  // Alertas automáticos — mesma lógica.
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
      {/* === Cabeçalho === */}
      <div className="flex items-end justify-between gap-4 pb-5 mb-1 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-1 bg-primary rounded-full" />
          <div>
            <h1 className="text-2xl font-heading font-semibold text-foreground tracking-tight">Dashboard Master</h1>
            <p className="text-[13px] text-muted-foreground mt-1">Visão consolidada — todas as revendas</p>
          </div>
        </div>
      </div>

      {/* === KPIs === */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MasterStatCard icon={TrendingUp}      label="Prêmio Total da Carteira" value={fmt(totalPortfolioPremium)} sub="todas as apólices"     palette="premio" />
        <MasterStatCard icon={FileText}        label="Apólices Ativas"          value={activePolicies || data.policies.length} sub="na carteira"          palette="apolices" />
        <MasterStatCard icon={ClipboardList}   label="Cotações em Aberto"      value={openQuotes}                  sub="em andamento no funil" palette="cotacoes" />
        <MasterStatCard icon={Building2}       label="Revendas Ativas"         value={activeResellers}             sub="parceiros"            palette="revendas" />
      </div>

      {/* === Abas === */}
      <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="bg-transparent border-b border-border h-10 p-0 rounded-none gap-6 w-full justify-start">
        <TabsTrigger value="geral"        className="bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none text-muted-foreground data-[state=active]:text-foreground rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-1.5 h-10">Visão Geral</TabsTrigger>
        <TabsTrigger value="comercial"    className="bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none text-muted-foreground data-[state=active]:text-foreground rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-1.5 h-10">Comercial</TabsTrigger>
        <TabsTrigger value="seguradoras"  className="bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none text-muted-foreground data-[state=active]:text-foreground rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-1.5 h-10">Seguradoras</TabsTrigger>
      </TabsList>

        {/* === ABA: VISÃO GERAL === */}
        <TabsContent value="geral" className="space-y-4 mt-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2"><PremiumCommissionTrendChart policies={data.policies} /></div>

            {/* Alertas automáticos */}
            <div className="bg-card border border-border rounded-lg p-5">
              <div className="flex items-center gap-2 mb-5">
                <AlertTriangle className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-heading font-semibold text-foreground">Alertas Automáticos</h3>
              </div>
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="w-11 h-11 rounded-md border border-border bg-muted flex items-center justify-center mb-3">
                    <Trophy className="h-4 w-4 text-primary/70" />
                  </div>
                  <p className="text-xs text-muted-foreground">Nenhum alerta no momento</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {alerts.map((a, i) => (
                    <div
                      key={i}
                      className={`text-xs px-3 py-2.5 rounded-md border flex items-start gap-2.5 ${
                        a.type === "critical"
                          ? "bg-destructive/10 border-destructive/30 text-destructive"
                          : "bg-secondary/10 border-secondary/30 text-secondary"
                      }`}
                    >
                      <span className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${a.type === "critical" ? "bg-destructive" : "bg-secondary"}`} />
                      <span className="leading-relaxed text-foreground">{a.msg}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* === ABA: COMERCIAL === */}
        <TabsContent value="comercial" className="space-y-4 mt-5">
          {/* Ranking de revendas */}
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-heading font-semibold text-foreground">Ranking Geral de Revendas</h3>
              </div>
              <span className="text-[11px] text-muted-foreground">{resellerRanking.length} revendas</span>
            </div>
            {resellerRanking.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-10">Nenhuma revenda cadastrada</p>
            ) : (
              <div className="divide-y divide-border/60">
                {resellerRanking.map((r, i) => {
                  const meta = r.target > 0 ? Math.min(100, Math.round((r.realized / r.target) * 100)) : null;
                  return (
                    <div key={r.name} className="flex items-center gap-4 px-5 py-3 hover:bg-muted/40 transition-colors">
                      <span className={`text-xs font-bold w-6 h-6 rounded flex items-center justify-center shrink-0 ${
                        i === 0 ? "bg-primary text-primary-foreground" :
                        i === 1 ? "bg-muted-foreground/40 text-foreground" :
                        i === 2 ? "bg-chart-3/60 text-white" :
                        "bg-muted text-muted-foreground border border-border"
                      }`}>
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{r.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{r.city || "—"}</p>
                      </div>
                      {meta !== null && (
                        <div className="hidden sm:block w-28 shrink-0">
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1.5">
                            <span>Meta</span><span className="font-medium text-foreground">{meta}%</span>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${meta < 50 ? "bg-destructive" : meta >= 100 ? "bg-secondary" : "bg-primary"}`} style={{ width: `${meta}%` }} />
                          </div>
                        </div>
                      )}
                      <span className="text-sm font-heading font-semibold text-foreground shrink-0">{fmt(r.realized)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <SalespersonProductivityPanel quotes={data.quotes} />
            <CommissionsBySalespersonPanel policies={data.policies} />
          </div>
        </TabsContent>

        {/* === ABA: SEGURADORAS === */}
        <TabsContent value="seguradoras" className="space-y-4 mt-5">
          <div className="bg-card border border-border rounded-lg p-5">
            <h3 className="text-sm font-heading font-semibold text-foreground mb-5">Distribuição por Ramo</h3>
            {pieData.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-12">Nenhuma apólice emitida ainda</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 items-center">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value" paddingAngle={2}>
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.color} stroke="#ffffff" strokeWidth={2} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2.5">
                  {pieData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: d.color }} />
                        <span className="text-foreground truncate">{d.name}</span>
                      </div>
                      <span className="font-semibold text-foreground shrink-0">{d.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <InsurerDistribution policies={data.policies} />
            <InsurerPremiumSummary policies={data.policies} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}