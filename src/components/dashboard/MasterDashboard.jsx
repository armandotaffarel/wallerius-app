import { useState, useMemo } from "react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { TrendingUp, FileText, Building2, ClipboardList, Filter, X, BarChart3 } from "lucide-react";
import { normalizeRamo } from "@/lib/ramoNormalization";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const fmt = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtInt = (v) => Number(v || 0).toLocaleString("pt-BR");

// Paleta padrão do sistema
const BLUE = "#2563eb";
const GREEN = "#16a34a";
const BAR_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#64748b"];
const TERMINAL_QUOTE_STATUSES = ["apolice_emitida", "negocio_efetivado", "negocio_perdido", "cancelada"];

// Valor por métrica (prêmio, comissão, apólices, cotações em aberto)
const metricValue = (item, metric) => {
  if (metric === "premio") return Number(item.premium || 0);
  if (metric === "comissao") return Number(item.commission_value || (Number(item.premium || 0) * (Number(item.commission_rate || 0) / 100)));
  if (metric === "apolices") return 1;
  if (metric === "cotacoes") return 1;
  return 0;
};

// Chave de mês YYYY-MM — usa primeiro campo de data disponível.
const monthKey = (item) => {
  const src = item.start_date || item.closing_coverage_start || item.effectuated_at || item.created_date;
  if (!src) return null;
  return String(src).slice(0, 7);
};

export default function MasterDashboard({ data, allResellersData, user }) {
  const [metric, setMetric] = useState("premio");
  const [groupBy, setGroupBy] = useState("mes");
  const [months, setMonths] = useState(6);
  const [filterInsurer, setFilterInsurer] = useState("todas");
  const [filterRamo, setFilterRamo] = useState("todos");

  // Listas dinâmicas para filtros (sempre a partir de allResellersData — todos os dados)
  const sourceData = allResellersData || data;
  const availableInsurers = useMemo(() => {
    const set = new Set();
    sourceData.policies.forEach((p) => { if (p.insurer) set.add(p.insurer); });
    sourceData.quotes.forEach((q) => { if (q.closed_insurer) set.add(q.closed_insurer); if (q.insurer) set.add(q.insurer); });
    return Array.from(set).sort();
  }, [sourceData]);

  const availableRamos = useMemo(() => {
    const set = new Set();
    sourceData.policies.forEach((p) => { if (p.insurance_line) set.add(normalizeRamo(p.insurance_line)); });
    sourceData.quotes.forEach((q) => {
      if (q.type) set.add(normalizeRamo(q.type));
      if (q.closed_type) set.add(normalizeRamo(q.closed_type));
    });
    return Array.from(set).sort();
  }, [sourceData]);

  // Aplica filtros de Seguradora / Ramo em policies e quotes
  const filteredPolicies = useMemo(() => {
    let out = data.policies;
    if (filterInsurer !== "todas") out = out.filter((p) => p.insurer === filterInsurer);
    if (filterRamo !== "todos") out = out.filter((p) => normalizeRamo(p.insurance_line) === filterRamo);
    return out;
  }, [data.policies, filterInsurer, filterRamo]);

  const filteredQuotes = useMemo(() => {
    let out = data.quotes;
    if (filterInsurer !== "todas")
      out = out.filter((q) => (q.closed_insurer || q.insurer) === filterInsurer);
    if (filterRamo !== "todos")
      out = out.filter((q) => normalizeRamo(q.closed_type || q.type) === filterRamo);
    return out;
  }, [data.quotes, filterInsurer, filterRamo]);

  // KPIs refletindo o filtro atual
  const kpis = useMemo(() => {
    const totalPremium = filteredPolicies.reduce((s, p) => s + (p.premium || 0), 0);
    const totalCommission = filteredPolicies.reduce((s, p) => s + (p.commission_value || 0), 0);
    const apolices = filteredPolicies.length;
    const cotacoesAbertas = filteredQuotes.filter((q) => !TERMINAL_QUOTE_STATUSES.includes(q.status)).length;
    return { totalPremium, totalCommission, apolices, cotacoesAbertas };
  }, [filteredPolicies, filteredQuotes]);

  // Build chart data — usa cotações quando métrica=cotacoes; senão apólices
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

    // Agrupamento por categoria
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

  // Resumo do período (soma)
  const periodTotal = chartData.reduce((s, d) => s + d.value, 0);

  // Reseta filtros secundários quando muda agrupamento (não afeta dataset, só conveniência visual)
  const hasActiveFilter = filterInsurer !== "todas" || filterRamo !== "todos";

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
      </div>

      {/* === KPIs (filtrados) === */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={TrendingUp} label="Prêmio Filtrado" value={fmt(kpis.totalPremium)} accent="text-primary" />
        <KpiCard icon={FileText} label="Comissão Filtrada" value={fmt(kpis.totalCommission)} accent="text-secondary" />
        <KpiCard icon={Building2} label="Apólices Filtradas" value={fmtInt(kpis.apolices)} accent="text-chart-3" />
        <KpiCard icon={ClipboardList} label="Cotações em Aberto" value={fmtInt(kpis.cotacoesAbertas)} accent="text-chart-4" />
      </div>

      {/* === Gráfico único com filtros === */}
      <div className="bg-card border border-border rounded-lg p-5">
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
              onClick={() => { setFilterInsurer("todas"); setFilterRamo("todos"); }}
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

        {/* Renderiza Gráfico */}
        {chartData.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-16">Nenhum dado para os filtros selecionados</p>
        ) : (
          <ResponsiveContainer width="100%" height={360}>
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
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => isMoney ? `${v / 1000}k` : v} />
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
                <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => isMoney ? `${v / 1000}k` : v} />
                <YAxis type="category" dataKey="label" width={160} tick={{ fontSize: 11, fill: "#1f2535" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [valueFormat(Number(v)), metricLabel(metric)]}
                  cursor={{ fill: "#f1f5f9" }}
                  contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                  itemStyle={{ color: "#1f2535" }}
                  labelStyle={{ color: "#64748b", fontWeight: 600 }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={18}>
                  {chartData.map((_, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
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

function KpiCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="bg-card border border-border rounded-lg p-4 flex items-start gap-3">
      <div className={cn("h-9 w-9 rounded-md flex items-center justify-center shrink-0 bg-muted", "border border-border")}>
        <Icon className={cn("h-4 w-4", accent)} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.12em] truncate">{label}</p>
        <p className="text-lg font-heading font-semibold text-foreground leading-tight mt-0.5 truncate">{value}</p>
      </div>
    </div>
  );
}