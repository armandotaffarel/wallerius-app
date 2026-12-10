import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { Users, RefreshCw } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import SalesCentralFilters from "@/components/central/SalesCentralFilters";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import OverviewTab from "@/components/central/OverviewTab";
import EquipeTab from "@/components/central/EquipeTab";
import RotinaTab from "@/components/central/RotinaTab";
import MetasTab from "@/components/central/MetasTab";
import AlertasTab from "@/components/central/AlertasTab";
import VendedorNotasTab from "@/components/central/VendedorNotasTab";
import DiagnosticoTab from "@/components/central/DiagnosticoTab";
import {
  loadSalesCentralBase,
  fetchVendedores,
  computeVendedorMetrics,
  computeTeamKpis,
  sellerMatchesPolicy,
} from "@/lib/salesCentralData";

const PERIOD_PRESETS = [
  { key: "this_month", label: "Mês corrente" },
  { key: "last_month", label: "Mês anterior" },
  { key: "this_quarter", label: "Trimestre" },
  { key: "this_half", label: "Semestre" },
  { key: "this_year", label: "Ano" },
];

function periodRange(key) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  if (key === "this_month") return { start: new Date(y, m, 1), end: new Date(y, m + 1, 0), label: now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) };
  if (key === "last_month") {
    const lm = m === 0 ? 11 : m - 1;
    const ly = m === 0 ? y - 1 : y;
    return { start: new Date(ly, lm, 1), end: new Date(ly, lm + 1, 0), label: new Date(ly, lm, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) };
  }
  if (key === "this_quarter") {
    const q = Math.floor(m / 3);
    return { start: new Date(y, q * 3, 1), end: new Date(y, q * 3 + 3, 0), label: `T${Math.floor(m / 3) + 1}/${y}` };
  }
  if (key === "this_half") {
    // Semestre móvel: últimos 6 meses incluindo o mês corrente.
    // O semestre civil (S2 = Jul–Dez) coincide com o trimestre Q3 quando os meses
    // futuros ainda não têm produção, dando a impressão de que o semestre "não
    // atualiza". A janela móvel sempre mostra 6 meses reais de produção acumulada.
    const start = new Date(y, m - 5, 1);
    const end = new Date(y, m + 1, 0);
    const fmt = (d) => d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
    const sy = start.getFullYear();
    const ey = end.getFullYear();
    const label = sy === ey
      ? `${fmt(start)}–${fmt(end)} ${sy}`
      : `${fmt(start)}/${sy}–${fmt(end)}/${ey}`;
    return { start, end, label };
  }
  return { start: new Date(y, 0, 1), end: new Date(y, 11, 31), label: String(y) };
}

function monthKeyFromDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function SalesCentral() {
  const { user } = useOutletContext() || {};
  const userRole = user?.role;
  // Revenda tem exatamente as mesmas permissões de um vendedor (permissions.js) e o
  // item já aparece no menu — negar a tela aqui deixava o menu apontando para "acesso restrito".
  const isVendedor = ["vendedor", "preposto", "revenda"].includes(userRole);
  const isMaster = ["master", "admin"].includes(userRole);
  const [loading, setLoading] = useState(true);
  const [base, setBase] = useState(null);
  const [vendedores, setVendedores] = useState([]);
  const [periodKey, setPeriodKey] = useState("this_month");
  const [vendedorFilter, setVendedorFilter] = useState("todos");
  const [regiaoFilter, setRegiaoFilter] = useState("todas");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("overview");

  const loadData = async () => {
    setLoading(true);
    try {
      const [b, vends] = await Promise.all([
        loadSalesCentralBase(),
        fetchVendedores().catch(() => []),
      ]);
      setBase(b);
      if (isVendedor) {
        const myVends = vends.filter(v => v.email === user?.email);
        setVendedores(myVends.length > 0 ? myVends : (user?.email ? [user] : []));
      } else {
        setVendedores(vends);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (isMaster || isVendedor) loadData(); }, [isMaster, isVendedor]);

  const range = useMemo(() => periodRange(periodKey), [periodKey]);
  const periodMonths = useMemo(() => {
    const months = [];
    const cur = new Date(range.start);
    while (cur <= range.end) {
      months.push(monthKeyFromDate(cur));
      cur.setMonth(cur.getMonth() + 1);
    }
    return months;
  }, [range]);

  // Preposto_ids que possuem um vendedor-preposto ativo na lista — usados para
  // garantir que cada fechamento conte apenas uma vez no ranking (atribuição ao
  // preposto quando preposto_id está vinculado, evitando duplicidade).
  const claimedPrepostoIds = useMemo(
    () => new Set(vendedores.filter((v) => v.is_preposto && v.preposto_id).map((v) => v.preposto_id)),
    [vendedores]
  );

  // Registro do próprio usuário na lista de vendedores — traz o preposto_id quando
  // existe, permitindo casar a produção por preposto_id além do e-mail.
  const meSeller = useMemo(() => {
    if (!user?.email) return null;
    return vendedores.find((v) => v.email === user.email)
      || { email: user.email, full_name: user.full_name, nickname: user.nickname };
  }, [vendedores, user]);

  // Seleção individual de vendedor, busca e região: os filtros do topo restringem a
  // equipe visível (indicadores, tabela, ranking e abas).
  const vendedoresVisiveis = useMemo(() => {
    let list = vendedorFilter === "todos" ? vendedores : vendedores.filter((v) => v.email === vendedorFilter);
    const term = search.trim().toLowerCase();
    if (term) {
      list = list.filter((v) => [v.nickname, v.full_name, v.email]
        .some((x) => String(x || "").toLowerCase().includes(term)));
    }
    if (regiaoFilter !== "todas" && base) {
      const emailsNaRegiao = new Set(
        base.clients.filter((c) => c.state === regiaoFilter && c.salesperson_email).map((c) => c.salesperson_email)
      );
      list = list.filter((v) => emailsNaRegiao.has(v.email));
    }
    return list;
  }, [vendedores, vendedorFilter, search, regiaoFilter, base]);

  const metrics = useMemo(() => {
    if (!base || !vendedoresVisiveis.length) return [];
    return vendedoresVisiveis.map(v => computeVendedorMetrics(base, v, periodMonths, claimedPrepostoIds));
  }, [base, vendedoresVisiveis, periodMonths, claimedPrepostoIds]);

  // Para vendedores, filtra o base para conter apenas seus próprios registros,
  // garantindo que todas as abas (Rotina, Alertas, Visão Geral) vejam só o seu.
  const scopedBase = useMemo(() => {
    if (!base) return base;
    let scoped = base;
    if (isVendedor && meSeller) {
      const email = user?.email;
      // Mesma regra de atribuição das métricas (e-mail do vendedor + preposto por
      // ID/e-mail). Antes só o salesperson_email entrava: prepostos e revendas viam
      // "Meu Prêmio" zerado mesmo com produção registrada.
      scoped = {
        ...scoped,
        policies: scoped.policies.filter((p) => sellerMatchesPolicy(p, meSeller)),
        quotes: scoped.quotes.filter((q) => sellerMatchesPolicy(q, meSeller)),
        tasks: scoped.tasks.filter((t) => t.assignee_email === email),
        opportunities: scoped.opportunities.filter((o) => o.salesperson_email === email),
        clients: scoped.clients.filter((c) => c.salesperson_email === email),
        goals: scoped.goals.filter((g) => g.level === "salesperson" && g.target_id === email),
      };
    }
    // Filtro individual de vendedor (master): todas as abas passam a ver só ele.
    const sel = vendedorFilter !== "todos"
      ? vendedores.find((v) => v.email === vendedorFilter)
      : null;
    if (sel) {
      scoped = {
        ...scoped,
        policies: scoped.policies.filter((p) => sellerMatchesPolicy(p, sel)),
        quotes: scoped.quotes.filter((q) => sellerMatchesPolicy(q, sel)),
        tasks: scoped.tasks.filter((t) => t.assignee_email === sel.email),
        opportunities: scoped.opportunities.filter((o) => o.salesperson_email === sel.email),
        clients: scoped.clients.filter((c) => c.salesperson_email === sel.email),
        goals: scoped.goals.filter((g) => g.level === "salesperson" && g.target_id === sel.email),
      };
    }
    // Busca livre e região restringem a carteira visível nas abas.
    const term = search.trim().toLowerCase();
    if (term) {
      scoped = {
        ...scoped,
        clients: scoped.clients.filter((c) => String(c.name || "").toLowerCase().includes(term)),
        opportunities: scoped.opportunities.filter((o) => String(o.client_name || "").toLowerCase().includes(term)),
      };
    }
    if (regiaoFilter !== "todas") {
      scoped = { ...scoped, clients: scoped.clients.filter((c) => c.state === regiaoFilter) };
    }
    return scoped;
  }, [base, isVendedor, meSeller, user, vendedorFilter, vendedores, search, regiaoFilter]);

  const teamKpis = useMemo(() => (scopedBase ? computeTeamKpis(scopedBase, metrics, periodMonths) : null), [scopedBase, metrics, periodMonths]);

  const regioes = useMemo(() => {
    if (!base) return [];
    const set = new Set();
    base.clients.forEach((c) => { if (c.state) set.add(c.state); });
    return Array.from(set).sort();
  }, [base]);

  if (!isMaster && !isVendedor) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center gap-3">
        <Users className="h-10 w-10 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Acesso restrito a Vendedores e Gestores.</p>
      </div>
    );
  }

  if (loading || !base) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px] mx-auto">
      <PageHeader
        title="Central de Vendedores"
        subtitle={isVendedor ? "Seus indicadores, anotações e alertas" : "Gestão comercial da equipe: rotina, performance e desenvolvimento"}
        icon={Users}
        actions={
          <button onClick={loadData} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded-md hover:bg-muted/50">
            <RefreshCw className="h-3.5 w-3.5" /> Atualizar
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex items-center gap-1 bg-muted/60 rounded-lg p-1 max-w-full overflow-x-auto">
          {PERIOD_PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => setPeriodKey(p.key)}
              className={`px-3 py-1.5 shrink-0 rounded-md text-xs font-medium transition-colors ${periodKey === p.key ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {isMaster && (
          <SalesCentralFilters
            periodLabel={range.label}
            vendedorFilter={vendedorFilter}
            setVendedorFilter={setVendedorFilter}
            vendedores={vendedores}
            regiaoFilter={regiaoFilter}
            setRegiaoFilter={setRegiaoFilter}
            regioes={regioes}
            search={search}
            setSearch={setSearch}
          />
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex w-full max-w-full overflow-x-auto justify-start gap-1 h-auto">
          <TabsTrigger className="shrink-0 whitespace-nowrap" value="overview">Visão Geral</TabsTrigger>
          {isMaster && <TabsTrigger className="shrink-0 whitespace-nowrap" value="equipe">Equipe</TabsTrigger>}
          <TabsTrigger className="shrink-0 whitespace-nowrap" value="rotina">Rotina Comercial</TabsTrigger>
          <TabsTrigger className="shrink-0 whitespace-nowrap" value="metas">Metas</TabsTrigger>
          <TabsTrigger className="shrink-0 whitespace-nowrap" value="alertas">Alertas</TabsTrigger>
          <TabsTrigger className="shrink-0 whitespace-nowrap" value="anotacoes">Anotações</TabsTrigger>
          {isMaster && <TabsTrigger className="shrink-0 whitespace-nowrap" value="diagnostico">Diagnóstico</TabsTrigger>}
        </TabsList>
        <TabsContent value="overview" className="mt-4">
          <OverviewTab base={scopedBase} vendedores={vendedores} metrics={metrics} teamKpis={teamKpis} range={range} periodMonths={periodMonths} isVendedor={isVendedor} user={user} />
        </TabsContent>
        {isMaster && (
          <TabsContent value="equipe" className="mt-4">
            <EquipeTab base={scopedBase} vendedores={vendedoresVisiveis} metrics={metrics} />
          </TabsContent>
        )}
        <TabsContent value="rotina" className="mt-4">
          <RotinaTab base={scopedBase} vendedores={vendedores} />
        </TabsContent>
        <TabsContent value="metas" className="mt-4">
          <MetasTab base={scopedBase} vendedores={vendedoresVisiveis} metrics={metrics} isVendedor={isVendedor} user={user} periodMonths={periodMonths} />
        </TabsContent>
        <TabsContent value="alertas" className="mt-4">
          <AlertasTab base={scopedBase} vendedores={vendedores} isVendedor={isVendedor} isMaster={isMaster} user={user} scopeEmail={vendedorFilter !== "todos" ? vendedorFilter : null} />
        </TabsContent>
        <TabsContent value="anotacoes" className="mt-4">
          <VendedorNotasTab user={user} vendedores={vendedores} isMaster={isMaster} />
        </TabsContent>
        {isMaster && <TabsContent value="diagnostico" className="mt-4"><DiagnosticoTab base={base} vendedores={vendedores} /></TabsContent>}
      </Tabs>
    </div>
  );
}