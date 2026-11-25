import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Target, TrendingUp, Award, AlertTriangle, Users,
  FileText, Layers, Lock, ArrowUpRight, ArrowDownRight
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import PageHeader from "@/components/shared/PageHeader";
import StatCard from "@/components/shared/StatCard";
import { isDateInRange } from "@/lib/periodPresets";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { withRetry } from "@/lib/retry";
import { createProductionFilter } from "@/lib/productionEligibility";
import { indexMovementsByPolicy, applyMovementsToPolicies } from "@/lib/policyMovementEnricher";

const PERF_PRESETS = [
  { key: "this_week", label: "Semanal" },
  { key: "this_month", label: "Mensal" },
  { key: "this_quarter", label: "Trimestral" },
  { key: "this_half", label: "Semestral" },
  { key: "this_year", label: "Anual" },
  { key: "custom", label: "Personalizado" }
];

// Calcula { start, end } para o preset escolhido. default: Trimestral (corrente).
function getPerfRange(key, customRange) {
  if (key === "custom") {
    if (!customRange?.start || !customRange?.end) return null;
    return {
      start: new Date(customRange.start + "T00:00:00"),
      end: new Date(customRange.end + "T23:59:59")
    };
  }
  const now = new Date();
  if (key === "this_week") {
    const day = (now.getDay() + 6) % 7; // segunda-feira = 0
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
    return {
      start,
      end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59, 999)
    };
  }
  if (key === "this_month") {
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
    };
  }
  if (key === "this_quarter") {
    const q = Math.floor(now.getMonth() / 3);
    return {
      start: new Date(now.getFullYear(), q * 3, 1),
      end: new Date(now.getFullYear(), q * 3 + 3, 0, 23, 59, 59, 999)
    };
  }
  if (key === "this_half") {
    const h = now.getMonth() < 6 ? 0 : 6;
    return {
      start: new Date(now.getFullYear(), h, 1),
      end: new Date(now.getFullYear(), h + 6, 0, 23, 59, 59, 999)
    };
  }
  if (key === "this_year") {
    return {
      start: new Date(now.getFullYear(), 0, 1),
      end: new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999)
    };
  }
  return null;
}

// Período anterior equivalente (para cálculo de delta vs período corrente).
function getPreviousRange(key, customRange) {
  const cur = getPerfRange(key, customRange);
  if (!cur) return null;
  const start = cur.start;
  const end = cur.end;
  if (key === "this_week") {
    return {
      start: new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7),
      end: new Date(end.getFullYear(), end.getMonth(), end.getDate() - 7, 23, 59, 59, 999)
    };
  }
  if (key === "this_month") {
    return {
      start: new Date(start.getFullYear(), start.getMonth() - 1, 1),
      end: new Date(end.getFullYear(), end.getMonth(), 0, 23, 59, 59, 999)
    };
  }
  if (key === "this_quarter") {
    return {
      start: new Date(start.getFullYear(), start.getMonth() - 3, 1),
      end: new Date(end.getFullYear(), end.getMonth(), 0, 23, 59, 59, 999)
    };
  }
  if (key === "this_half") {
    return {
      start: new Date(start.getFullYear(), start.getMonth() - 6, 1),
      end: new Date(end.getFullYear(), end.getMonth(), 0, 23, 59, 59, 999)
    };
  }
  if (key === "this_year") {
    return {
      start: new Date(start.getFullYear() - 1, 0, 1),
      end: new Date(end.getFullYear() - 1, 11, 31, 23, 59, 59, 999)
    };
  }
  // custom: desloca pela duração exata mais 1 dia
  const durMs = end.getTime() - start.getTime();
  return {
    start: new Date(start.getTime() - durMs - 86400000),
    end: new Date(start.getTime() - 1)
  };
}

const fmtBRL = (n) =>
  `R$ ${(Number(n) || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

const STATUS_META = {
  atingido: { label: "Atingiu", cls: "bg-secondary/10 text-secondary border-secondary/20" },
  risco: { label: "Em risco", cls: "bg-chart-3/10 text-chart-3 border-chart-3/20" },
  abaixo: { label: "Abaixo", cls: "bg-destructive/10 text-destructive border-destructive/20" },
  sem_meta: { label: "Sem meta", cls: "bg-muted text-muted-foreground border-border" }
};

export default function VendedoresPerformanceJunior() {
  const { user } = useOutletContext() || {};
  const role = user?.role;

  const [loading, setLoading] = useState(true);
  const [policies, setPolicies] = useState([]);
  const [goals, setGoals] = useState([]);
  const [users, setUsers] = useState([]);
  const [resellers, setResellers] = useState([]);
  const [periodKey, setPeriodKey] = useState("this_year");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [ramoFilter, setRamoFilter] = useState("all");
  const [vendedorFilter, setVendedorFilter] = useState("all");

  // Restrição: somente Master (ou admin) podem ver
  const isMaster = role === "master" || role === "admin";

  useEffect(() => {
    const load = async () => {
      if (user && !isMaster) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const [polData, goalData, resData, movements] = await Promise.all([
          withRetry(() => base44.entities.Policy.list("-created_date", 2000)).catch(() => []),
          withRetry(() => base44.entities.Goal.list("-created_date", 1000)).catch(() => []),
          withRetry(() => base44.entities.Reseller.list("-created_date", 500)).catch(() => []),
          withRetry(() => base44.entities.PolicyMovement.list("-created_date", 3000)),
        ]);
        // Negócios fechados que ainda não viraram apólice formal (status
        // "negocio_efetivado") — processo leve, sem transmissão. Sem isso, vendas
        // de vendedores que fecharam negócios ainda sem apólice emitida não
        // apareciam nos totais/ranque de performance (ex.: Nayra, Lucas, Mateus).
        let quoteData = [];
        try {
          quoteData = await withRetry(() => base44.entities.Quote.list("-created_date", 2000));
        } catch (e) {
          quoteData = [];
        }
        const efetivados = (quoteData || [])
          .filter((q) => q.status === "negocio_efetivado")
          .map(quoteToPolicyLike);
        // Cancelamentos e endossos ajustam o prêmio (cancelamento com parcelas pagas conta
        // só o valor retido), igual ao Dashboard Geral e aos Relatórios.
        const vigentes = applyMovementsToPolicies([...(polData || []), ...efetivados], indexMovementsByPolicy(movements));
        setPolicies(vigentes.filter(createProductionFilter(movements, polData)));
        setGoals(goalData || []);
        setResellers(resData || []);

        let uData = [];
        try {
          uData = await withRetry(() => base44.entities.User.list("-created_date", 1000));
        } catch (e) {
          uData = [];
        }
        setUsers(uData || []);
      } catch (e) {
        console.error("erro performance vendedores:", e);
      } finally {
        setLoading(false);
      }
    };
    if (user) load();
  }, [user, isMaster]);

  const range = useMemo(
    () => getPerfRange(periodKey, customRange),
    [periodKey, customRange]
  );
  const prevRange = useMemo(
    () => getPreviousRange(periodKey, customRange),
    [periodKey, customRange]
  );

  // Apólices dentro do período + ramo + vendedor selecionado.
  // Sem filtro de `p.premium > 0` — conta todas as apólices (inclusive as com
  // prêmio <= 0, p.ex. cancelamentos/endossos), na mesma metodologia do
  // Dashboard Master, evitando divergência dos KPIs entre as duas telas.
  const polsInPeriod = useMemo(
    () =>
      policies.filter(
        (p) =>
          (ramoFilter === "all" || p.insurance_line === ramoFilter) &&
          (vendedorFilter === "all" || p.salesperson_email === vendedorFilter) &&
          isDateInRange(p.effectuated_at || p.start_date || p.created_date, range)
      ),
    [policies, range, ramoFilter, vendedorFilter]
  );

  // Apólices do período anterior (mesmo ramo + vendedor) — usado só para delta
  const polsPrevPeriod = useMemo(
    () =>
      policies.filter(
        (p) =>
          p.premium > 0 &&
          (ramoFilter === "all" || p.insurance_line === ramoFilter) &&
          (vendedorFilter === "all" || p.salesperson_email === vendedorFilter) &&
          isDateInRange(p.effectuated_at || p.start_date || p.created_date, prevRange)
      ),
    [policies, prevRange, ramoFilter, vendedorFilter]
  );

  // Lista de ramos disponíveis para o filtro (a partir de todas as apólices)
  const ramosOptions = useMemo(() => {
    const set = new Set();
    policies.forEach((p) => {
      if (p.insurance_line) set.add(p.insurance_line);
    });
    return Array.from(set).sort();
  }, [policies]);

  // Lista completa de vendedores para o filtro (todos, inclusive gestores de
  // revenda que também vendem e salesperson_email já presentes em apólices —
  // para garantir que apareçam mesmo sem produção no período selecionado).
  const vendedorOptions = useMemo(() => {
    const set = new Map();
    (users || []).forEach((u) => {
      if ((u.role === "vendedor" || u.role === "admin_revenda") && u.email) {
        set.set(u.email, u.nickname || u.display_name || u.full_name || u.email);
      }
    });
    policies.forEach((p) => {
      if (p.salesperson_email && !set.has(p.salesperson_email)) {
        set.set(p.salesperson_email, p.salesperson_name || p.salesperson_email);
      }
    });
    return Array.from(set.entries())
      .map(([email, name]) => ({ email, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [users, policies]);

  const vendedores = useMemo(() => {
    // Mapa de vendedores em escopo — inclui:
    //   - usuários com role vendedor ou admin_revenda (gestor de revenda que também vende)
    //   - qualquer salesperson_email que apareceu em apólice alguma (mesmo fora do período)
    const vendedorMap = new Map();

    (users || []).forEach((u) => {
      if ((u.role === "vendedor" || u.role === "admin_revenda") && u.email) {
        vendedorMap.set(u.email, {
          email: u.email,
          name: u.nickname || u.display_name || u.full_name || u.email,
          reseller_id: u.reseller_id
        });
      }
    });

    // Inclui todo salesperson_email já registrado em alguma apólice (garante
    // que apareçam no combo/filtro mesmo sem produção neste período).
    policies.forEach((p) => {
      if (!p.salesperson_email) return;
      if (!vendedorMap.has(p.salesperson_email)) {
        vendedorMap.set(p.salesperson_email, {
          email: p.salesperson_email,
          name: p.salesperson_name || p.salesperson_email,
          reseller_id: p.reseller_id
        });
      } else {
        const v = vendedorMap.get(p.salesperson_email);
        if (!v.reseller_id && p.reseller_id) v.reseller_id = p.reseller_id;
        if (v.name === v.email && p.salesperson_name) v.name = p.salesperson_name;
      }
    });

    // Soma metas dos vendedores visíveis
    const mySellerEmails = new Set(vendedorMap.keys());
    const relevantGoals = goals.filter(
      (g) =>
        g.level === "salesperson" &&
        g.metric === "premium" &&
        mySellerEmails.has(g.target_id)
    );
    const metaByEmail = {};
    relevantGoals.forEach((g) => {
      metaByEmail[g.target_id] = (metaByEmail[g.target_id] || 0) + (g.value || 0);
    });

    const resellerNameById = {};
    resellers.forEach((r) => {
      resellerNameById[r.id] = r.name;
    });

    const lista = Array.from(vendedorMap.values()).map((v) => {
      const polsV = polsInPeriod.filter((p) => p.salesperson_email === v.email);
      const apolices = polsV.length;
      const premio = polsV.reduce((s, p) => s + (p.premium || 0), 0);
      const ticket = apolices > 0 ? premio / apolices : 0;
      const ramoCounts = {};
      polsV.forEach((p) => {
        const r = p.insurance_line || "(sem ramo)";
        ramoCounts[r] = (ramoCounts[r] || 0) + 1;
      });
      const ramoPrincipal =
        Object.entries(ramoCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";

      const meta = metaByEmail[v.email] || 0;
      const atingido = meta > 0 ? (premio / meta) * 100 : premio > 0 ? 100 : 0;
      const status =
        meta === 0
          ? "sem_meta"
          : atingido >= 100
          ? "atingido"
          : atingido >= 70
          ? "risco"
          : "abaixo";

      return {
        email: v.email,
        name: v.name,
        reseller: resellerNameById[v.reseller_id] || "—",
        apolices,
        ticket,
        ramoPrincipal,
        meta,
        premio,
        atingido,
        status
      };
    });

    return lista
      .filter((v) =>
        vendedorFilter !== "all"
          ? v.email === vendedorFilter
          : v.apolices > 0 || v.meta > 0
      )
      .sort((a, b) => b.premio - a.premio || b.atingido - a.atingido);
  }, [users, policies, polsInPeriod, goals, resellers, vendedorFilter]);

  const totais = useMemo(() => {
    const totalMeta = vendedores.reduce((s, v) => s + v.meta, 0);
    // Total de apólices/prêmio baseado em polsInPeriod (mesma fonte do "Distribuição
    // por Ramo"), não na soma dos vendedores — apólices sem salesperson_email não
    // entram no detalhe por vendedor, mas fazem parte do total do período (mesma
    // metodologia do Dashboard Master, evitando divergência de KPIs).
    const totalPremio = polsInPeriod.reduce((s, p) => s + (p.premium || 0), 0);
    const atingGeral = totalMeta > 0 ? (totalPremio / totalMeta) * 100 : 0;
    const atingidos = vendedores.filter((v) => v.status === "atingido").length;
    const abaixo = vendedores.filter((v) => v.status === "abaixo").length;
    const risco = vendedores.filter((v) => v.status === "risco").length;
    const totalApolices = polsInPeriod.length;
    const ticketMedio = totalApolices > 0 ? totalPremio / totalApolices : 0;
    const premioMedio = vendedores.length > 0 ? totalPremio / vendedores.length : 0;
    const premioPrev = polsPrevPeriod.reduce((s, p) => s + (p.premium || 0), 0);
    const delta =
      premioPrev > 0 ? ((totalPremio - premioPrev) / premioPrev) * 100 : null;
    return {
      totalMeta,
      totalPremio,
      atingGeral,
      atingidos,
      abaixo,
      risco,
      total: vendedores.length,
      totalApolices,
      ticketMedio,
      premioMedio,
      delta
    };
  }, [vendedores, polsPrevPeriod, polsInPeriod]);

  const ramosStats = useMemo(() => {
    const map = {};
    polsInPeriod.forEach((p) => {
      const ramo = p.insurance_line || "(sem ramo)";
      if (!map[ramo]) {
        map[ramo] = { ramo, apolices: 0, premio: 0, vendedoresSet: new Set() };
      }
      map[ramo].apolices++;
      map[ramo].premio += p.premium || 0;
      if (p.salesperson_email) map[ramo].vendedoresSet.add(p.salesperson_email);
    });
    return Object.values(map)
      .map((r) => ({
        ramo: r.ramo,
        apolices: r.apolices,
        premio: r.premio,
        ticketMedio: r.apolices > 0 ? r.premio / r.apolices : 0,
        vendedores: r.vendedoresSet.size
      }))
      .sort((a, b) => b.premio - a.premio);
  }, [polsInPeriod]);

  const ramosChartData = useMemo(
    () =>
      ramosStats.slice(0, 10).map((r) => ({
        name: (r.ramo || "").slice(0, 18),
        premio: Math.round(r.premio),
        apolices: r.apolices
      })),
    [ramosStats]
  );

  const chartData = useMemo(
    () =>
      vendedores
        .slice(0, 15)
        .map((v) => ({
          name: (v.name.split(" ")[0] || v.email).slice(0, 14),
          meta: Math.round(v.meta),
          premio: Math.round(v.premio)
        })),
    [vendedores]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!isMaster) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Performance dos Vendedores"
          subtitle="Comparativo de metas × prêmios emitidos, segmentado por período e ramo"
        />
        <div className="flex flex-col items-center justify-center h-64 space-y-3">
          <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center">
            <Lock className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="text-sm font-semibold">Acesso restrito</p>
          <p className="text-xs text-muted-foreground max-w-md text-center">
            Esta tela é exclusiva do gestor Master. Vendedores, backoffice e
            demais perfis não possuem permissão de visualização.
          </p>
        </div>
      </div>
    );
  }

  const DeltaLabel = ({ delta }) => {
    if (delta === null || Number.isNaN(delta)) return <span className="text-[11px] text-muted-foreground">sem período anterior</span>;
    const up = delta >= 0;
    const Icon = up ? ArrowUpRight : ArrowDownRight;
    return (
      <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${up ? "text-secondary" : "text-destructive"}`}>
        <Icon className="h-3 w-3" />
        {Math.abs(delta).toFixed(0)}% vs período anterior
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance dos Vendedores"
        subtitle="Comparativo de metas × prêmios emitidos, segmentado por período e ramo"
      />

      {/* Filtro de período + ramo */}
      <div className="flex flex-wrap items-center gap-2">
        {PERF_PRESETS.map((p) => (
          <Button
            key={p.key}
            size="sm"
            variant={periodKey === p.key ? "default" : "outline"}
            className={
              periodKey === p.key
                ? "bg-primary text-primary-foreground h-7 px-3 text-xs"
                : "h-7 px-3 text-xs"
            }
            onClick={() => setPeriodKey(p.key)}
          >
            {p.label}
          </Button>
        ))}
        {periodKey === "custom" && (
          <div className="flex items-center gap-1.5 ml-1">
            <Input
              type="date"
              value={customRange.start || ""}
              onChange={(e) => setCustomRange({ ...customRange, start: e.target.value })}
              className="h-7 w-36 text-xs bg-muted/50"
            />
            <span className="text-xs text-muted-foreground">até</span>
            <Input
              type="date"
              value={customRange.end || ""}
              onChange={(e) => setCustomRange({ ...customRange, end: e.target.value })}
              className="h-7 w-36 text-xs bg-muted/50"
            />
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Vendedor:</span>
          <Select value={vendedorFilter} onValueChange={setVendedorFilter}>
            <SelectTrigger className="h-8 w-60 text-xs">
              <SelectValue placeholder="Todos os vendedores" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os vendedores</SelectItem>
              {vendedorOptions.map((v) => (
                <SelectItem key={v.email} value={v.email}>
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground">Ramo:</span>
          <Select value={ramoFilter} onValueChange={setRamoFilter}>
            <SelectTrigger className="h-8 w-56 text-xs">
              <SelectValue placeholder="Todos os ramos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os ramos</SelectItem>
              {ramosOptions.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* KPIs principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Target}
          label="Meta Total"
          value={fmtBRL(totais.totalMeta)}
          sub={`${totais.total} vendedores`}
          color="primary"
        />
        <StatCard
          icon={TrendingUp}
          label="Prêmio Emitido"
          value={fmtBRL(totais.totalPremio)}
          sub={<DeltaLabel delta={totais.delta} />}
          color="secondary"
        />
        <StatCard
          icon={FileText}
          label="Apólices no período"
          value={totais.totalApolices}
          sub={`ticket médio: ${fmtBRL(totais.ticketMedio)}`}
          color="chart3"
        />
        <StatCard
          icon={Award}
          label="Atingimento Geral"
          value={`${totais.atingGeral.toFixed(1)}%`}
          sub={
            totais.atingGeral >= 100
              ? "meta batida"
              : totais.atingGeral >= 70
              ? "em risco"
              : "abaixo"
          }
          color="primary"
        />
      </div>

      {/* KPIs secundários */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={AlertTriangle}
          label="Abaixo da meta"
          value={totais.abaixo}
          sub={`${totais.risco} em risco · ${totais.atingidos} no alvo`}
          color="destructive"
        />
        <StatCard
          icon={Users}
          label="Prêmio médio/vendedor"
          value={fmtBRL(totais.premioMedio)}
          sub={`${totais.total} vendedores ativos`}
          color="primary"
        />
        <StatCard
          icon={Layers}
          label="Ramos no período"
          value={ramosStats.length}
          sub={ramosStats.length > 0 ? `${ramosStats[0].ramo} líder` : "—"}
          color="chart3"
        />
        <StatCard
          icon={Award}
          label="Ticket médio geral"
          value={fmtBRL(totais.ticketMedio)}
          sub="por apólice emitida"
          color="secondary"
        />
      </div>

      {/* Distribuição por Ramo */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" /> Distribuição por Ramo (Top 10)
        </h3>
        {ramosStats.length === 0 ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            Sem apólices emitidas no período/ramo selecionado.
          </p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={ramosChartData} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  stroke="hsl(var(--muted-foreground))"
                />
                <YAxis
                  tickFormatter={(v) =>
                    `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}k`
                  }
                  tick={{ fontSize: 11 }}
                  stroke="hsl(var(--muted-foreground))"
                />
                <Tooltip
                  formatter={(v) => fmtBRL(v)}
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="premio"
                  name="Prêmio Emitido"
                  fill="hsl(var(--primary))"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground border-b border-border">
                    <th className="pb-2 font-medium">Ramo</th>
                    <th className="pb-2 font-medium text-right">Apólices</th>
                    <th className="pb-2 font-medium text-right">Prêmio</th>
                    <th className="pb-2 font-medium text-right">Ticket Médio</th>
                    <th className="pb-2 font-medium text-right">Vendedores</th>
                    <th className="pb-2 font-medium text-right">% do total</th>
                  </tr>
                </thead>
                <tbody>
                  {ramosStats.map((r) => (
                    <tr key={r.ramo} className="border-b border-border/50 last:border-0">
                      <td className="py-2.5 font-medium">{r.ramo}</td>
                      <td className="py-2.5 text-right">{r.apolices}</td>
                      <td className="py-2.5 text-right font-medium">{fmtBRL(r.premio)}</td>
                      <td className="py-2.5 text-right">{fmtBRL(r.ticketMedio)}</td>
                      <td className="py-2.5 text-right text-muted-foreground">{r.vendedores}</td>
                      <td className="py-2.5 text-right text-muted-foreground">
                        {totais.totalPremio > 0
                          ? ((r.premio / totais.totalPremio) * 100).toFixed(1)
                          : 0}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Meta × Prêmio por vendedor */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" /> Meta × Prêmio Emitido (Top 15 vendedores)
        </h3>
        {chartData.length === 0 ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            Sem dados de metas e prêmios no período selecionado.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <YAxis
                tickFormatter={(v) =>
                  `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}k`
                }
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <Tooltip
                formatter={(v) => fmtBRL(v)}
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 12
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="meta" name="Meta" fill="hsl(var(--chart-3))" radius={[6, 6, 0, 0]} />
              <Bar dataKey="premio" name="Prêmio Emitido" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Detalhe por vendedor */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" /> Detalhe por Vendedor
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="pb-2 px-3 font-medium">Vendedor</th>
                <th className="pb-2 px-3 font-medium">Revenda</th>
                <th className="pb-2 px-3 font-medium text-right">Apólices</th>
                <th className="pb-2 px-3 font-medium text-right">Prêmio</th>
                <th className="pb-2 px-3 font-medium text-right min-w-[110px]">Ticket médio</th>
                <th className="pb-2 px-3 font-medium min-w-[120px]">Ramo principal</th>
                <th className="pb-2 px-3 font-medium text-right">Meta</th>
                <th className="pb-2 px-3 font-medium text-right">Atingimento</th>
                <th className="pb-2 px-3 font-medium text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {vendedores.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-6 text-center text-muted-foreground text-xs"
                  >
                    Nenhum vendedor com apólice no período/filtro selecionado.
                  </td>
                </tr>
              ) : (
                vendedores.map((v) => {
                  const sm = STATUS_META[v.status];
                  return (
                    <tr key={v.email} className="border-b border-border/50 last:border-0">
                      <td className="py-2.5 px-3 font-medium">{v.name}</td>
                      <td className="py-2.5 px-3 text-muted-foreground">{v.reseller}</td>
                      <td className="py-2.5 px-3 text-right">{v.apolices}</td>
                      <td className="py-2.5 px-3 text-right font-medium">{fmtBRL(v.premio)}</td>
                      <td className="py-2.5 px-3 text-right text-muted-foreground tabular-nums">
                        {fmtBRL(v.ticket)}
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">{v.ramoPrincipal}</td>
                      <td className="py-2.5 px-3 text-right">{fmtBRL(v.meta)}</td>
                      <td className="py-2.5 px-3 text-right text-muted-foreground tabular-nums">
                        {v.atingido.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${sm.cls}`}
                        >
                          {sm.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="text-xs font-semibold border-t-2 border-border">
                <td className="pt-2.5 px-3" colSpan={2}>
                  Totais ({totais.total} vendedores)
                </td>
                <td className="pt-2.5 px-3 text-right">{totais.totalApolices}</td>
                <td className="pt-2.5 px-3 text-right">{fmtBRL(totais.totalPremio)}</td>
                <td className="pt-2.5 px-3 text-right tabular-nums">{fmtBRL(totais.ticketMedio)}</td>
                <td className="pt-2.5 px-3 text-muted-foreground text-xs font-normal">—</td>
                <td className="pt-2.5 px-3 text-right">{fmtBRL(totais.totalMeta)}</td>
                <td className="pt-2.5 px-3 text-right tabular-nums">{totais.atingGeral.toFixed(1)}%</td>
                <td className="pt-2.5 px-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}