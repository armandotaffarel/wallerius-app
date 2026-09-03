import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import {
  TrendingUp, FileText, Building2, ClipboardList, Filter, X, BarChart3,
  RefreshCcw, BellRing, Target, Trophy, AlertTriangle, Coins, RotateCw
} from "lucide-react";
import { normalizeRamo } from "@/lib/ramoNormalization";
import { getInsurerColor } from "@/lib/insurerColors";
import InsurerMonthlyChart from "@/components/dashboard/InsurerMonthlyChart";
import ResellerMonthlyProductionChart from "@/components/dashboard/ResellerMonthlyProductionChart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtInt = (v) => Number(v || 0).toLocaleString("pt-BR");

// Paleta padrão do sistema (tokens chart-1..5 + variações)
const BLUE = "#2563eb";
const GREEN = "#16a34a";
const BAR_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#64748b"];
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
const isoDate = (d) => d.toISOString().slice(0, 10);

export default function MasterDashboard({ data, allResellersData, user, onRefresh }) {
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
    const limite60 = addDays(now, 60);
    const renovacoes60d = data.renewals.filter((r) => {
      if (!r.end_date) return false;
      const endDate = new Date(r.end_date);
      return endDate >= now && endDate <= limite60 && r.status !== "encerrada" && r.status !== "renovada";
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
        return { label: `${MONTH_LABELS[parseInt(m, 10) - 1]}/${y.slice(2)}`, value: byMonth[k] };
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

  const isMoney = metric !== "apolices" && metric !== "cotacoes";
  const valueFormat = isMoney ? fmt : fmtInt;
  const chartColor = metric === "comissao" ? GREEN : BLUE;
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
      if (pct < 50) out.push({ msg: `${r.name} está a ${pct}% da meta mensal`, type: "critical", to: "/resellers" });
      else if (pct >= 80 && pct < 100) out.push({ msg: `${r.name} atingiu ${pct}% da meta — no caminho certo`, type: "info", to: "/resellers" });
    });
    if (opKpis.renovacoes60d > 0) out.push({ msg: `${opKpis.renovacoes60d} renovação(ões) vencendo nos próximos 60 dias`, type: "info", to: "/renewals" });
    if (opKpis.tarefasAtrasadas > 0) out.push({ msg: `${opKpis.tarefasAtrasadas} tarefa(s) atrasada(s)`, type: "critical", to: "/tasks" });
    return out;
  }, [sourceData, opKpis]);

  return (
    <div className="space-y-5">
      {/* === Cabeçalho === */}
      <div className="flex items-end justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-1 bg-primary rounded-full" />
          <div>
            <h1 className="text-2xl font-heading font-semibold text-foreground tracking-tight">Dashboard Master</h1>
            <p className="text-[13px] text-muted-foreground mt-1">Visão consolidada — todas as revendas</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-4 text-right text-xs text-muted-foreground">
            <div>
              <p className="uppercase tracking-[0.12em] text-[10px]">Revendas ativas</p>
              <p className="text-base font-heading font-semibold text-foreground">{opKpis.revendasAtivas}</p>
            </div>
            <div className="w-px h-8 bg-border" />
            <div>
              <p className="uppercase tracking-[0.12em] text-[10px]">Meta mensal (todas)</p>
              <p className="text-base font-heading font-semibold text-foreground">{fmt(opKpis.metaMensalTotal)}</p>
            </div>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            title="Atualizar dados do dashboard"
            className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-md border border-border bg-card hover:bg-accent text-foreground transition-colors disabled:opacity-60"
          >
            <RotateCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            {refreshing ? "Atualizando" : "Atualizar"}
          </button>
        </div>
      </div>

      {/* === KPIs Financeiros (filtrados) === */}
      <div>
        <div className="flex items-center justify-between gap-3 mb-2.5 ml-1">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.14em]">
            Indicadores Financeiros — por início de vigência
          </p>
          <Select value={filterMonth} onValueChange={setFilterMonth}>
            <SelectTrigger className="w-[210px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Período: todos os meses</SelectItem>
              {availableMonths.map((m) => (
                <SelectItem key={m} value={m}>Vigência iniciando em {monthLabel(m)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard icon={TrendingUp} label={filterMonth === "todos" ? "Prêmio (todos os meses)" : `Prêmio ${monthLabel(filterMonth)}`} value={fmt(kpis.totalPremium)} accent="text-primary" iconBg="bg-primary/10" to="/policies" />
          <KpiCard icon={Coins} label={filterMonth === "todos" ? "Comissão (todos os meses)" : `Comissão ${monthLabel(filterMonth)}`} value={fmt(kpis.totalCommission)} accent="text-secondary" iconBg="bg-secondary/10" to="/commissions" />
          <KpiCard icon={FileText} label="Ticket Médio Apólice" value={fmt(kpis.ticketMedio)} accent="text-chart-3" iconBg="bg-chart-3/10" to="/policies" />
          <KpiCard icon={Building2} label={filterMonth === "todos" ? "Registros (todos os meses)" : `Registros ${monthLabel(filterMonth)}`} value={fmtInt(kpis.apolices)} accent="text-chart-4" iconBg="bg-chart-4/10" to="/policies" />
        </div>
      </div>

      {/* === KPIs Operacionais === */}
      <div>
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.14em] mb-2.5 ml-1">Indicadores Operacionais</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard icon={ClipboardList} label="Cotações em Aberto" value={fmtInt(kpis.cotacoesAbertas)} accent="text-primary" iconBg="bg-primary/10" to="/quotes" />
          <KpiCard icon={RefreshCcw} label="Renovações 60 dias" value={fmtInt(opKpis.renovacoes60d)} accent="text-chart-3" iconBg="bg-chart-3/10" to="/renewals" />
          <KpiCard icon={BellRing} label="Tarefas Atrasadas" value={fmtInt(opKpis.tarefasAtrasadas)} accent="text-destructive" iconBg="bg-destructive/10" to="/tasks" />
          <KpiCard icon={Target} label="Cotações x Apólices" value={kpis.apolices > 0 ? `${Math.round((kpis.apolices / (kpis.apolices + kpis.cotacoesAbertas)) * 100)}%` : "—"} accent="text-secondary" iconBg="bg-secondary/10" to="/quotes" />
        </div>
      </div>

      {/* === Gráfico único com filtros === */}
      <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
        {/* Barra de filtros */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground shrink-0 mr-1">
            <Filter className="h-3.5 w-3.5 text-primary" /> Filtros
          </div>

          <Select value={metric} onValueChange={setMetric}>
            <SelectTrigger className="w-[150px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="premio">Prêmio</SelectItem>
              <SelectItem value="comissao">Comissão</SelectItem>
              <SelectItem value="apolices">Nº de Apólices</SelectItem>
              <SelectItem value="cotacoes">Cotações em Aberto</SelectItem>
            </SelectContent>
          </Select>

          <Select value={groupBy} onValueChange={setGroupBy}>
            <SelectTrigger className="w-[170px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="mes">Por Mês</SelectItem>
              <SelectItem value="seguradora">Por Seguradora</SelectItem>
              <SelectItem value="ramo">Por Ramo</SelectItem>
              <SelectItem value="vendedor">Por Vendedor</SelectItem>
              <SelectItem value="revenda">Por Revenda</SelectItem>
            </SelectContent>
          </Select>

          {groupBy === "mes" && (
            <div className="flex gap-0.5 bg-muted border border-border rounded-md p-0.5">
              {[3, 6, 12].map((m) => (
                <button
                  key={m}
                  onClick={() => setMonths(m)}
                  className={cn("h-6 px-2.5 text-[11px] rounded font-medium transition-colors",
                    months === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {m}m
                </button>
              ))}
            </div>
          )}

          <div className="w-px h-6 bg-border mx-1" />

          <Select value={filterInsurer} onValueChange={setFilterInsurer}>
            <SelectTrigger className="w-[170px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Seguradora: Todas</SelectItem>
              {availableInsurers.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={filterRamo} onValueChange={setFilterRamo}>
            <SelectTrigger className="w-[170px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Ramo: Todos</SelectItem>
              {availableRamos.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>

          {hasActiveFilter && (
            <button
              onClick={() => { setFilterInsurer("todas"); setFilterRamo("todos"); setFilterMonth("todos"); }}
              className="text-xs h-8 px-2.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-md flex items-center gap-1"
            >
              <X className="h-3 w-3" /> Limpar
            </button>
          )}
        </div>

        {/* Título do gráfico dinâmico */}
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-heading font-semibold text-foreground">
              {metricLabel(metric)} {groupBy === "mes" ? "ao longo do tempo" : `por ${groupByLabel(groupBy)}`}
            </h3>
          </div>
          <span className="text-[11px] text-muted-foreground">
            {groupBy === "mes" ? `Últimos ${months} meses` : `Top ${chartData.length}`} · Total: <span className="font-semibold text-foreground">{valueFormat(periodTotal)}</span>
          </span>
        </div>

        {chartData.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-16">Nenhum dado para os filtros selecionados</p>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            {groupBy === "mes" ? (
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="metricGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColor} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={chartColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} dy={6} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => (isMoney ? `${v / 1000}k` : v)} />
                <Tooltip
                  formatter={(v) => [valueFormat(Number(v)), metricLabel(metric)]}
                  cursor={{ stroke: chartColor, strokeOpacity: 0.3, strokeWidth: 1 }}
                  contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                  itemStyle={{ color: "#1f2535" }}
                  labelStyle={{ color: "#64748b", fontWeight: 600 }}
                />
                <Area type="monotone" dataKey="value" stroke={chartColor} strokeWidth={2.5} fill="url(#metricGrad)"
                  dot={{ r: 2, fill: chartColor, strokeWidth: 0 }} activeDot={{ r: 4, fill: chartColor, stroke: "#fff", strokeWidth: 1 }} />
              </AreaChart>
            ) : (
              <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => (isMoney ? `${v / 1000}k` : v)} />
                <YAxis type="category" dataKey="label" width={160} tick={{ fontSize: 11, fill: "#1f2535" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [valueFormat(Number(v)), metricLabel(metric)]}
                  cursor={{ fill: "#f1f5f9" }}
                  contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                  itemStyle={{ color: "#1f2535" }}
                  labelStyle={{ color: "#64748b", fontWeight: 600 }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={18}>
                  {chartData.map((entry, i) => <Cell key={i} fill={groupBy === "seguradora" ? getInsurerColor(entry.label) : BAR_COLORS[i % BAR_COLORS.length]} />)}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {/* === Comparativo mensal por seguradora === */}
      <InsurerMonthlyChart policies={filteredPolicies} />

      {/* === Produção por revenda no mês atual === */}
      <ResellerMonthlyProductionChart policies={filteredPolicies} resellers={sourceData.resellers} />

      {/* === ResumosLaterais === */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Ranking Top 5 Revendas */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
          <div className="flex items-center gap-2 mb-3">
            <Trophy className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-heading font-semibold text-foreground">Top 5 Revendas (Prêmio)</h3>
          </div>
          {resellerRanking.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">Nenhum dado</p>
          ) : (
            <div className="space-y-2.5">
              {resellerRanking.map((r, i) => (
                <button
                  key={r.name}
                  onClick={() => navigate("/policies", { state: { reseller_id: r.id } })}
                  className="w-full flex items-center gap-2.5 text-left hover:bg-accent/40 rounded-md px-1 -mx-1 py-1 transition-colors"
                  title="Ver apólices desta revenda"
                >
                  <span className={cn("text-[11px] font-bold w-5 text-center shrink-0",
                    i === 0 ? "text-primary" : "text-muted-foreground")}>{i + 1}º</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-foreground truncate">{r.name}</p>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-1">
                      <div className={cn("h-full rounded-full", i === 0 ? "bg-primary" : i === 1 ? "bg-secondary" : "bg-chart-4")}
                        style={{ width: `${(r.value / resellerRanking[0].value) * 100}%` }} />
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-foreground shrink-0">{fmt(r.value)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Top 5 Seguradoras */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
          <div className="flex items-center gap-2 mb-3">
            <Building2 className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-heading font-semibold text-foreground">Top 5 Seguradoras (Prêmio)</h3>
          </div>
          {insurerRanking.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">Nenhum dado</p>
          ) : (
            <div className="space-y-2.5">
              {insurerRanking.map((s, i) => (
                <button
                  key={s.name}
                  onClick={() => setFilterInsurer((prev) => (prev === s.name ? "todas" : s.name))}
                  className={cn("w-full flex items-center gap-2.5 text-left rounded-md px-1 -mx-1 py-1 transition-colors",
                    filterInsurer === s.name ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-accent/40")}
                  title={filterInsurer === s.name ? "Remover filtro desta seguradora" : "Filtrar dashboard por esta seguradora"}
                >
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ background: getInsurerColor(s.name) }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-foreground truncate">{s.name}</p>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-1">
                      <div className="h-full rounded-full" style={{ width: `${(s.value / insurerRanking[0].value) * 100}%`, background: getInsurerColor(s.name) }} />
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-foreground shrink-0">{fmt(s.value)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Alertas automáticos */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-heading font-semibold text-foreground">Alertas Automáticos</h3>
          </div>
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <div className="w-10 h-10 rounded-md border border-border bg-muted flex items-center justify-center mb-2">
                <Trophy className="h-4 w-4 text-primary/70" />
              </div>
              <p className="text-xs text-muted-foreground">Nenhum alerta no momento</p>
            </div>
          ) : (
            <div className="space-y-2">
              {alerts.map((a, i) => (
                <button
                  key={i}
                  onClick={a.to ? () => navigate(a.to) : undefined}
                  className={cn("w-full text-left text-xs px-2.5 py-2 rounded-md border flex items-start gap-2 transition-colors",
                    a.to && "cursor-pointer hover:bg-accent/40",
                    a.type === "critical" ? "bg-destructive/10 border-destructive/30 text-destructive" : "bg-secondary/10 border-secondary/30 text-secondary")}
                  title={a.to ? "Abrir registro" : undefined}
                >
                  <span className={cn("mt-1 h-1.5 w-1.5 rounded-full shrink-0", a.type === "critical" ? "bg-destructive" : "bg-secondary")} />
                  <span className="leading-relaxed text-foreground">{a.msg}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function metricLabel(m) {
  return { premio: "Prêmio", comissao: "Comissão", apolices: "Nº de Apólices", cotacoes: "Cotações em Aberto" }[m] || "Valor";
}
function groupByLabel(g) {
  return { mes: "Mês", seguradora: "Seguradora", ramo: "Ramo", vendedor: "Vendedor", revenda: "Revenda" }[g] || "Categoria";
}

function KpiCard({ icon: Icon, label, value, accent, iconBg, to }) {
  const navigate = useNavigate();
  const interactive = !!to;
  return (
    <div
      onClick={interactive ? () => navigate(to) : undefined}
      className={cn("bg-card border border-border rounded-xl p-4 flex items-center gap-3.5 shadow-soft transition-all",
        interactive && "cursor-pointer hover:shadow-soft-lg hover:border-primary/40 hover:-translate-y-0.5")}
      title={interactive ? `Abrir ${label}` : undefined}
    >
      <div className={cn("h-11 w-11 rounded-xl flex items-center justify-center shrink-0", iconBg)}>
        <Icon className={cn("h-5 w-5", accent)} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.12em] truncate">{label}</p>
        <p className="text-[19px] font-heading font-bold text-foreground leading-tight mt-0.5 truncate">{value}</p>
      </div>
    </div>
  );
}