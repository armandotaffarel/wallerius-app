import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Trophy } from "lucide-react";
import { normalizeRamo } from "@/lib/ramoNormalization";
import { parseDateOnly } from "@/lib/dateFormat";
import InsurerMonthlyChart from "@/components/dashboard/InsurerMonthlyChart";
import ResellerMonthlyProductionChart from "@/components/dashboard/ResellerMonthlyProductionChart";
import MasterDashboardHeader from "@/components/dashboard/executive/MasterDashboardHeader";
import MasterDashboardIndicators from "@/components/dashboard/executive/MasterDashboardIndicators";
import MasterAnalysisFilters from "@/components/dashboard/executive/MasterAnalysisFilters";
import MasterAnalysisChart from "@/components/dashboard/executive/MasterAnalysisChart";
import MasterDashboardRanking from "@/components/dashboard/executive/MasterDashboardRanking";
import MasterDashboardAlerts from "@/components/dashboard/executive/MasterDashboardAlerts";
import { dashboardInsurerColor } from "@/components/dashboard/executive/dashboardPresentation";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const TERMINAL_QUOTE_STATUSES = ["apolice_emitida", "negocio_efetivado", "negocio_perdido", "cancelada"];

// Valor por métrica
const metricValue = (item, metric) => {
  if (metric === "premio") return Number(item.premium || 0);
  if (metric === "comissao") return Number(item.commission_value || 0);
  return 1; // apolices / cotacoes
};

// Chave de mês YYYY-MM (primeiro campo de data disponível)
const monthKey = (item) => {
  const src = item.start_date || item.closing_coverage_start || item.effectuated_at || item.created_date;
  if (!src) return null;
  return String(src).slice(0, 7);
};

const today = () => new Date();
const addDays = (d, days) => { const nd = new Date(d); nd.setDate(nd.getDate() + days); return nd; };

export default function MasterDashboard({ data, allResellersData, resellerFilter, notices, assistant, onRefresh }) {
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try { if (onRefresh) await onRefresh(); } finally { setTimeout(() => setRefreshing(false), 600); }
  };
  const [metric, setMetric] = useState("premio");
  const [groupBy, setGroupBy] = useState("mes");
  const [months, setMonths] = useState(6);
  const [filterInsurer, setFilterInsurer] = useState("todas");
  const [filterRamo, setFilterRamo] = useState("todos");
  // Período dos KPIs financeiros — sempre pelo INÍCIO DE VIGÊNCIA (start_date /
  // closing_coverage_start). Sem isso os cartões somavam a base inteira (todos os
  // meses), o que fazia prêmio e comissão parecerem incorretos.
  const [filterMonth, setFilterMonth] = useState("todos");

  const sourceData = allResellersData || data;

  // Listas dinâmicas para filtros
  const availableInsurers = useMemo(() => {
    const set = new Set();
    sourceData.policies.forEach((p) => { if (p.insurer) set.add(p.insurer); });
    sourceData.quotes.forEach((q) => { if (q.closed_insurer) set.add(q.closed_insurer); if (q.insurer) set.add(q.insurer); });
    return Array.from(set).sort();
  }, [sourceData]);

  const availableRamos = useMemo(() => {
    const set = new Set();
    sourceData.policies.forEach((p) => { if (p.insurance_line) set.add(normalizeRamo(p.insurance_line)); });
    sourceData.quotes.forEach((q) => { if (q.type) set.add(normalizeRamo(q.type)); if (q.closed_type) set.add(normalizeRamo(q.closed_type)); });
    return Array.from(set).sort();
  }, [sourceData]);

  // Meses disponíveis (por início de vigência)
  const availableMonths = useMemo(() => {
    const set = new Set();
    data.policies.forEach((p) => { const k = monthKey(p); if (k) set.add(k); });
    return Array.from(set).sort().reverse();
  }, [data.policies]);

  // Aplica filtros de Seguradora / Ramo / Período (início de vigência)
  const filteredPolicies = useMemo(() => {
    let out = data.policies;
    if (filterInsurer !== "todas") out = out.filter((p) => p.insurer === filterInsurer);
    if (filterRamo !== "todos") out = out.filter((p) => normalizeRamo(p.insurance_line) === filterRamo);
    if (filterMonth !== "todos") out = out.filter((p) => monthKey(p) === filterMonth);
    return out;
  }, [data.policies, filterInsurer, filterRamo, filterMonth]);

  const filteredQuotes = useMemo(() => {
    let out = data.quotes;
    if (filterInsurer !== "todas") out = out.filter((q) => (q.closed_insurer || q.insurer) === filterInsurer);
    if (filterRamo !== "todos") out = out.filter((q) => normalizeRamo(q.closed_type || q.type) === filterRamo);
    return out;
  }, [data.quotes, filterInsurer, filterRamo]);

  // === KPIs financeiros (filtrados) ===
  const kpis = useMemo(() => {
    const totalPremium = filteredPolicies.reduce((s, p) => s + (p.premium || 0), 0);
    const totalCommission = filteredPolicies.reduce((s, p) => s + (p.commission_value || 0), 0);
    const apolices = filteredPolicies.length;
    const ticketMedio = apolices > 0 ? totalPremium / apolices : 0;
    const cotacoesAbertas = filteredQuotes.filter((q) => !TERMINAL_QUOTE_STATUSES.includes(q.status)).length;
    return { totalPremium, totalCommission, apolices, ticketMedio, cotacoesAbertas };
  }, [filteredPolicies, filteredQuotes]);

  // === KPIs operacionais (escopo por revenda, sem filtro de Seguradora/Ramo) ===
  const opKpis = useMemo(() => {
    const now = today();
    now.setHours(0, 0, 0, 0);
    const limite60 = addDays(now, 60);
    // Renovação usa `expiry_date` (não `end_date`, campo da apólice) — sem isso o KPI ficava sempre em 0.
    const renovacoes60d = data.renewals.filter((r) => {
      const endDate = parseDateOnly(r.expiry_date);
      return endDate && endDate >= now && endDate <= limite60 && !["renewed", "lost", "cancelled"].includes(r.status);
    }).length;
    const tarefasAtrasadas = data.tasks.filter((t) => !t.completed && t.due_date && new Date(t.due_date) < now).length;
    const metaMensalTotal = data.resellers.reduce((s, r) => s + (r.monthly_target || 0), 0);
    const revendasAtivas = data.resellers.filter((r) => r.status === "active").length;
    return { renovacoes60d, tarefasAtrasadas, metaMensalTotal, revendasAtivas };
  }, [data.renewals, data.tasks, data.resellers]);

  // === Dados do gráfico ===
  const chartData = useMemo(() => {
    const useQuotes = metric === "cotacoes";
    const dataset = useQuotes
      ? filteredQuotes.filter((q) => !TERMINAL_QUOTE_STATUSES.includes(q.status))
      : filteredPolicies;
    const valueOf = (item) => metricValue(item, metric);

    if (groupBy === "mes") {
      const byMonth = {};
      dataset.forEach((item) => {
        const k = monthKey(item);
        if (!k) return;
        byMonth[k] = (byMonth[k] || 0) + valueOf(item);
      });
      const keys = Object.keys(byMonth).sort();
      const slice = keys.slice(-months);
      return slice.map((k) => {
        const [y, m] = k.split("-");
        return { month: k, label: `${MONTH_LABELS[parseInt(m, 10) - 1]}/${y.slice(2)}`, value: byMonth[k] };
      });
    }

    const groups = {};
    dataset.forEach((item) => {
      let label;
      if (groupBy === "seguradora") label = (metric === "cotacoes" ? (item.closed_insurer || item.insurer) : item.insurer) || "Não informado";
      else if (groupBy === "ramo") label = normalizeRamo(metric === "cotacoes" ? (item.closed_type || item.type) : item.insurance_line) || "Não informado";
      else if (groupBy === "vendedor") label = item.salesperson_name || item.salesperson_email || "Sem vendedor";
      else if (groupBy === "revenda") {
        const r = sourceData.resellers.find((r) => r.id === item.reseller_id);
        label = r?.name || "Sem revenda";
      }
      groups[label] = (groups[label] || 0) + valueOf(item);
    });
    return Object.entries(groups)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }, [filteredPolicies, filteredQuotes, metric, groupBy, months, sourceData]);

  const periodTotal = chartData.reduce((s, d) => s + d.value, 0);
  const hasActiveFilter = filterInsurer !== "todas" || filterRamo !== "todos" || filterMonth !== "todos";
  const monthLabel = (k) => `${MONTH_LABELS[parseInt(k.split("-")[1], 10) - 1]}/${k.split("-")[0].slice(2)}`;

  // === Ranking de revendas (filtrado por Seguradora/Ramo) ===
  const resellerRanking = useMemo(() => {
    const groups = {};
    filteredPolicies.forEach((p) => {
      const r = sourceData.resellers.find((r) => r.id === p.reseller_id);
      const name = r?.name || "Sem revenda";
      if (!groups[name]) groups[name] = { id: p.reseller_id, value: 0 };
      groups[name].value += p.premium || 0;
    });
    return Object.entries(groups).map(([name, g]) => ({ name, id: g.id, value: g.value })).sort((a, b) => b.value - a.value).slice(0, 5);
  }, [filteredPolicies, sourceData.resellers]);

  // === Top seguradoras (filtrado por Ramo) ===
  const insurerRanking = useMemo(() => {
    const groups = {};
    filteredPolicies.forEach((p) => {
      const name = p.insurer || "Não informado";
      groups[name] = (groups[name] || 0) + (p.premium || 0);
    });
    return Object.entries(groups).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5);
  }, [filteredPolicies]);

  // === Alertas automáticos ===
  const alerts = useMemo(() => {
    const out = [];
    // Revendas abaixo da meta
    opKpis; // mantém dependência sem warn
    const resellers = sourceData.resellers.filter((r) => r.monthly_target > 0);
    resellers.forEach((r) => {
      const realized = sourceData.policies.filter((p) => p.reseller_id === r.id).reduce((s, p) => s + (p.premium || 0), 0);
      const pct = Math.round((realized / r.monthly_target) * 100);
      if (pct < 50) out.push({ msg: `${r.name} está a ${pct}% da meta mensal`, type: "critical", to: "/revendas" });
      else if (pct >= 80 && pct < 100) out.push({ msg: `${r.name} atingiu ${pct}% da meta — no caminho certo`, type: "info", to: "/revendas" });
    });
    if (opKpis.renovacoes60d > 0) out.push({ msg: `${opKpis.renovacoes60d} renovação(ões) vencendo nos próximos 60 dias`, type: "info", to: "/renovacoes" });
    if (opKpis.tarefasAtrasadas > 0) out.push({ msg: `${opKpis.tarefasAtrasadas} tarefa(s) atrasada(s)`, type: "critical", to: "/tarefas" });
    return out;
  }, [sourceData, opKpis]);

  return (
    <div className="master-dashboard mx-auto w-full min-w-0 max-w-[120rem] space-y-5 pb-7 text-foreground lg:px-2 xl:space-y-6">
      <MasterDashboardHeader activeResellers={opKpis.revendasAtivas} monthlyGoal={opKpis.metaMensalTotal}
        onRefresh={handleRefresh} refreshing={refreshing} resellerFilter={resellerFilter} />

      <MasterDashboardIndicators kpis={kpis} opKpis={opKpis} filterMonth={filterMonth} setFilterMonth={setFilterMonth}
        availableMonths={availableMonths} monthLabel={monthLabel} />

      <MasterAnalysisChart metric={metric} groupBy={groupBy} months={months} selectedMonth={filterMonth} data={chartData} total={periodTotal}>
        <MasterAnalysisFilters metric={metric} setMetric={setMetric} groupBy={groupBy} setGroupBy={setGroupBy}
          months={months} setMonths={setMonths} filterInsurer={filterInsurer} setFilterInsurer={setFilterInsurer}
          filterRamo={filterRamo} setFilterRamo={setFilterRamo} availableInsurers={availableInsurers} availableRamos={availableRamos}
          onClear={hasActiveFilter ? () => { setFilterInsurer("todas"); setFilterRamo("todos"); setFilterMonth("todos"); } : undefined} />
      </MasterAnalysisChart>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:gap-6">
        <InsurerMonthlyChart policies={filteredPolicies} />
        <ResellerMonthlyProductionChart policies={filteredPolicies} resellers={sourceData.resellers} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2 xl:gap-6">{notices}</div>

      <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3 xl:gap-6">
        <MasterDashboardRanking title="Top 5 Revendas (Prêmio)" icon={Trophy} items={resellerRanking}
          actionTitle={() => "Ver apólices desta revenda"} onSelect={(r) => navigate("/apolices", { state: { reseller_id: r.id } })} />
        <MasterDashboardRanking title="Top 5 Seguradoras (Prêmio)" icon={Building2} items={insurerRanking} selected={filterInsurer}
          colorFor={dashboardInsurerColor} actionTitle={(active) => active ? "Remover filtro desta seguradora" : "Filtrar dashboard por esta seguradora"}
          onSelect={(s) => setFilterInsurer((prev) => prev === s.name ? "todas" : s.name)} />
        <div className="dashboard-panel lg:col-span-2 xl:col-span-1">
          <MasterDashboardAlerts alerts={alerts} onSelect={navigate} />
          <aside aria-label="Assistente de Renovações e Tarefas" className="border-t border-border">{assistant}</aside>
        </div>
      </div>
    </div>
  );
}