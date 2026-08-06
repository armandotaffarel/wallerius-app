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

// Paleta Executivo Escuro Premium — dourado como acento único.
const LINE_COLORS = ["#c5a059", "#a0a0a0", "#7a5c2d", "#d8d4cc", "#8b7242", "#5a5d65", "#9b8154", "#3a3a3a"];
const TERMINAL_QUOTE_STATUSES = ["apolice_emitida", "negocio_efetivado", "negocio_perdido", "cancelada"];

const G = "#c5a059"; // dourado
const BORDER = "#2c3035";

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
    <div className="space-y-6 bg-[#121418] -m-6 p-6 rounded-xl border border-[#2c3035]">
      {/* === Cabeçalho — tipografia branca + filete dourado === */}
      <div className="flex items-end justify-between gap-4 pb-5 mb-1 border-b border-[#2c3035]">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-1 bg-[#c5a059] rounded-full" />
            <h1 className="text-2xl font-heading font-semibold text-white tracking-tight">Dashboard Master</h1>
          </div>
          <p className="text-[13px] text-[#6e7177] mt-2 ml-3.5">Visão consolidada — todas as revendas</p>
        </div>
      </div>

      {/* === KPIs === */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MasterStatCard icon={TrendingUp}      label="Prêmio Total da Carteira" value={fmt(totalPortfolioPremium)} sub="todas as apólices"     palette="premio" />
        <MasterStatCard icon={FileText}        label="Apólices Ativas"          value={activePolicies || data.policies.length} sub="na carteira"          palette="apolices" />
        <MasterStatCard icon={ClipboardList}   label="Cotações em Aberto"      value={openQuotes}                  sub="em andamento no funil" palette="cotacoes" />
        <MasterStatCard icon={Building2}       label="Revendas Ativas"         value={activeResellers}             sub="parceiros"            palette="revendas" />
      </div>

      {/* === Abas — underline dourado === */}
      <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="bg-transparent border-b border-[#2c3035] h-10 p-0 rounded-none gap-6 w-full justify-start">
        <TabsTrigger value="geral"        className="bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none text-[#6e7177] data-[state=active]:text-white rounded-none border-b-2 border-transparent data-[state=active]:border-[#c5a059] px-1.5 h-10">Visão Geral</TabsTrigger>
        <TabsTrigger value="comercial"    className="bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none text-[#6e7177] data-[state=active]:text-white rounded-none border-b-2 border-transparent data-[state=active]:border-[#c5a059] px-1.5 h-10">Comercial</TabsTrigger>
        <TabsTrigger value="seguradoras"  className="bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none text-[#6e7177] data-[state=active]:text-white rounded-none border-b-2 border-transparent data-[state=active]:border-[#c5a059] px-1.5 h-10">Seguradoras</TabsTrigger>
      </TabsList>

        {/* === ABA: VISÃO GERAL === */}
        <TabsContent value="geral" className="space-y-4 mt-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2"><PremiumCommissionTrendChart policies={data.policies} /></div>

            {/* Alertas automáticos — card escuro acentuado */}
            <div className="bg-[#1a1d21] border border-[#2c3035] rounded-lg p-5">
              <div className="flex items-center gap-2 mb-5">
                <AlertTriangle className="h-4 w-4 text-[#c5a059]" />
                <h3 className="text-sm font-heading font-semibold text-white">Alertas Automáticos</h3>
              </div>
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="w-11 h-11 rounded-md border border-[#2c3035] bg-[#121418] flex items-center justify-center mb-3">
                    <Trophy className="h-4 w-4 text-[#c5a059]/70" />
                  </div>
                  <p className="text-xs text-[#6e7177]">Nenhum alerta no momento</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {alerts.map((a, i) => (
                    <div
                      key={i}
                      className={`text-xs px-3 py-2.5 rounded-md border flex items-start gap-2.5 ${
                        a.type === "critical"
                          ? "bg-red-500/8 border-red-500/25 text-red-300"
                          : "bg-[#c5a059]/8 border-[#c5a059]/25 text-[#d8b878]"
                      }`}
                    >
                      <span className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${a.type === "critical" ? "bg-red-400" : "bg-[#c5a059]"}`} />
                      <span className="leading-relaxed">{a.msg}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* === ABA: COMERCIAL === */}
        <TabsContent value="comercial" className="space-y-4 mt-5">
          {/* Ranking de revendas — tabela escura profissional */}
          <div className="bg-[#1a1d21] border border-[#2c3035] rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#2c3035]">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#c5a059]" />
                <h3 className="text-sm font-heading font-semibold text-white">Ranking Geral de Revendas</h3>
              </div>
              <span className="text-[11px] text-[#6e7177]">{resellerRanking.length} revendas</span>
            </div>
            {resellerRanking.length === 0 ? (
              <p className="text-xs text-[#6e7177] text-center py-10">Nenhuma revenda cadastrada</p>
            ) : (
              <div className="divide-y divide-[#2c3035]/60">
                {resellerRanking.map((r, i) => {
                  const meta = r.target > 0 ? Math.min(100, Math.round((r.realized / r.target) * 100)) : null;
                  return (
                    <div key={r.name} className="flex items-center gap-4 px-5 py-3 hover:bg-[#121418] transition-colors">
                      <span className={`text-xs font-bold w-6 h-6 rounded flex items-center justify-center shrink-0 ${
                        i === 0 ? "bg-[#c5a059] text-[#121418]" :
                        i === 1 ? "bg-[#a0a0a0] text-[#121418]" :
                        i === 2 ? "bg-[#7a5c2d] text-white" :
                        "bg-[#121418] border border-[#2c3035] text-[#6e7177]"
                      }`}>
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">{r.name}</p>
                        <p className="text-[11px] text-[#6e7177] truncate">{r.city || "—"}</p>
                      </div>
                      {meta !== null && (
                        <div className="hidden sm:block w-28 shrink-0">
                          <div className="flex items-center justify-between text-[10px] text-[#6e7177] mb-1.5">
                            <span>Meta</span><span className="font-medium text-[#d8d4cc]">{meta}%</span>
                          </div>
                          <div className="h-1 bg-[#121418] border border-[#2c3035] rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${meta < 50 ? "bg-red-400" : meta >= 100 ? "bg-[#c5a059]" : "bg-[#d8b878]"}`} style={{ width: `${meta}%` }} />
                          </div>
                        </div>
                      )}
                      <span className="text-sm font-heading font-semibold text-white shrink-0">{fmt(r.realized)}</span>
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
          <div className="bg-[#1a1d21] border border-[#2c3035] rounded-lg p-5">
            <h3 className="text-sm font-heading font-semibold text-white mb-5">Distribuição por Ramo</h3>
            {pieData.length === 0 ? (
              <p className="text-xs text-[#6e7177] text-center py-12">Nenhuma apólice emitida ainda</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 items-center">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value" paddingAngle={2}>
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.color} stroke="#1a1d21" strokeWidth={2} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2.5">
                  {pieData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: d.color }} />
                        <span className="text-[#d8d4cc] truncate">{d.name}</span>
                      </div>
                      <span className="font-semibold text-white shrink-0">{d.value}%</span>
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