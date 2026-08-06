import { useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { TrendingUp, FileText, Building2, ClipboardList, AlertTriangle, Trophy, ChevronRight } from "lucide-react";
import { normalizeRamo } from "@/lib/ramoNormalization";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import MasterStatCard from "./MasterStatCard";
import PremiumCommissionTrendChart from "./PremiumCommissionTrendChart";
import SalespersonProductivityPanel from "./SalespersonProductivityPanel";
import CommissionsBySalespersonPanel from "./CommissionsBySalespersonPanel";
import InsurerDistribution from "./InsurerDistribution";
import InsurerPremiumSummary from "./InsurerPremiumSummary";

// Paleta institucional Wallerius — preservada em arquivo para compartilhar com sub-panels internos do Master.
const LINE_COLORS = ["#0b3320", "#2d5a37", "#b89554", "#7a8c5c", "#3a6b46", "#c6a653"];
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
      {/* === Cabeçalho — mais limpo e hierarquizado === */}
      <div className="flex items-end justify-between gap-4 pb-4 border-b border-slate-200/70">
        <div>
          <h1 className="text-2xl font-heading font-bold text-[#0b3320] tracking-tight">Dashboard Master</h1>
          <p className="text-[13px] text-slate-500 mt-1">Visão consolidada — todas as revendas</p>
        </div>
      </div>

      {/* === KPIs — cards compactos, ícone em círculo === */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MasterStatCard icon={TrendingUp}      label="Prêmio Total da Carteira" value={fmt(totalPortfolioPremium)} sub="todas as apólices"     palette="premio" />
        <MasterStatCard icon={FileText}        label="Apólices Ativas"          value={activePolicies || data.policies.length} sub="na carteira"          palette="apolices" />
        <MasterStatCard icon={ClipboardList}   label="Cotações em Aberto"      value={openQuotes}                  sub="em andamento no funil" palette="cotacoes" />
        <MasterStatCard icon={Building2}       label="Revendas Ativas"         value={activeResellers}             sub="parceiros"            palette="revendas" />
      </div>

      {/* === Abas — estilo modernizado mantendo estrutura === */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-slate-100/60 h-9 p-1">
          <TabsTrigger value="geral"        className="data-[state=active]:bg-white data-[state=active]:text-[#0b3320] data-[state=active]:shadow-sm text-slate-500">Visão Geral</TabsTrigger>
          <TabsTrigger value="comercial"    className="data-[state=active]:bg-white data-[state=active]:text-[#0b3320] data-[state=active]:shadow-sm text-slate-500">Comercial</TabsTrigger>
          <TabsTrigger value="seguradoras"  className="data-[state=active]:bg-white data-[state=active]:text-[#0b3320] data-[state=active]:shadow-sm text-slate-500">Seguradoras</TabsTrigger>
        </TabsList>

        {/* === ABA: VISÃO GERAL === */}
        <TabsContent value="geral" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2"><PremiumCommissionTrendChart policies={data.policies} /></div>

            {/* Alertas automáticos — mesmo conteúdo, novo acabamento */}
            <div className="bg-white border border-slate-200/70 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,40,23,0.04)]">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="h-4 w-4 text-[#b89554]" />
                <h3 className="text-sm font-heading font-semibold text-[#0b3320]">Alertas Automáticos</h3>
              </div>
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="w-10 h-10 rounded-full bg-[#2d5a37]/10 flex items-center justify-center mb-2">
                    <Trophy className="h-4 w-4 text-[#2d5a37]" />
                  </div>
                  <p className="text-xs text-slate-400">Nenhum alerta no momento</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {alerts.map((a, i) => (
                    <div
                      key={i}
                      className={`text-xs px-3 py-2.5 rounded-lg border flex items-start gap-2 ${
                        a.type === "critical"
                          ? "bg-red-50 border-red-200/60 text-red-700"
                          : "bg-[#2d5a37]/8 border-[#2d5a37]/20 text-[#2d5a37]"
                      }`}
                    >
                      <span className={`mt-0.5 h-1.5 w-1.5 rounded-full shrink-0 ${a.type === "critical" ? "bg-red-500" : "bg-[#2d5a37]"}`} />
                      <span>{a.msg}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* === ABA: COMERCIAL === */}
        <TabsContent value="comercial" className="space-y-4 mt-4">
          {/* Ranking de revendas — card profissional */}
          <div className="bg-white border border-slate-200/70 rounded-xl shadow-[0_1px_2px_rgba(15,40,23,0.04)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/70">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#b89554]" />
                <h3 className="text-sm font-heading font-semibold text-[#0b3320]">Ranking Geral de Revendas</h3>
              </div>
              <span className="text-[11px] text-slate-400">{resellerRanking.length} revendas</span>
            </div>
            {resellerRanking.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">Nenhuma revenda cadastrada</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {resellerRanking.map((r, i) => {
                  const meta = r.target > 0 ? Math.min(100, Math.round((r.realized / r.target) * 100)) : null;
                  return (
                    <div key={r.name} className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50/60 transition-colors">
                      <span className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${i === 0 ? "bg-[#b89554] text-white" : i === 1 ? "bg-[#2d5a37] text-white" : i === 2 ? "bg-[#0b3320]/10 text-[#0b3320]" : "bg-slate-100 text-slate-500"}`}>
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-700 truncate">{r.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{r.city || "—"}</p>
                      </div>
                      {meta !== null && (
                        <div className="hidden sm:block w-24 shrink-0">
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span>Meta</span><span className="font-medium">{meta}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div className={`h-full rounded-full ${meta < 50 ? "bg-red-400" : meta >= 100 ? "bg-[#2d5a37]" : "bg-[#b89554]"}`} style={{ width: `${meta}%` }} />
                          </div>
                        </div>
                      )}
                      <span className="text-sm font-heading font-bold text-[#0b3320] shrink-0">{fmt(r.realized)}</span>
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
        <TabsContent value="seguradoras" className="space-y-4 mt-4">
          <div className="bg-white border border-slate-200/70 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,40,23,0.04)]">
            <h3 className="text-sm font-heading font-semibold text-[#0b3320] mb-4">Distribuição por Ramo</h3>
            {pieData.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-10">Nenhuma apólice emitida ainda</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" paddingAngle={2}>
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.color} stroke="#fff" strokeWidth={2} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2">
                  {pieData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: d.color }} />
                        <span className="text-slate-500 truncate">{d.name}</span>
                      </div>
                      <span className="font-medium text-[#0b3320]">{d.value}%</span>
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