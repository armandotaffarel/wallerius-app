import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Download, Plus, ChevronRight, RotateCcw, XCircle, CircleDollarSign, TrendingDown, Percent, Clock, Timer, CheckCircle2, CalendarClock, TrendingUp } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { exportToCsv } from "@/lib/exportCsv";
import { getUserDisplayName } from "@/lib/userDisplay";
import NewWalletRenewalDialog from "@/components/quotes/NewWalletRenewalDialog";
import StatusBadge from "@/components/shared/StatusBadge";
import SortableTh from "@/components/shared/SortableTh";

// Próxima renovação = fim da vigência anterior + 12 meses.
const computeNextRenewal = (endStr) => {
  const e = parseLocalDate(endStr);
  return e ? new Date(e.getFullYear() + 1, e.getMonth(), e.getDate()) : null;
};

const fmt = (v) => (v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "R$ 0,00");
const DAY_MS = 86400000;
const CLOSED_STATUSES = ["transmitida", "apolice_emitida", "negocio_efetivado", "negocio_perdido", "cancelada"];

function parseLocalDate(s) {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

// Mapeia o status do Quote de recontato para a etapa de recuperação.
const STAGES = [
  { key: "a_recuperar", label: "A Recuperar", color: "text-muted-foreground bg-muted" },
  { key: "contato_agendado", label: "Contato Agendado", color: "text-primary bg-primary/10" },
  { key: "em_negociacao", label: "Em Negociação", color: "text-chart-4 bg-chart-4/10" },
  { key: "cotacao", label: "Cotação", color: "text-chart-3 bg-chart-3/10" },
  { key: "proposta_enviada", label: "Proposta Enviada", color: "text-primary bg-primary/10" },
  { key: "recuperada", label: "Recuperada", color: "text-secondary bg-secondary/10" },
];
const STAGE_BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s]));

function quoteToStage(status) {
  if (!status) return "a_recuperar";
  if (["apolice_emitida", "negocio_efetivado", "negociacao_fechada", "dados_fechamento_pendente"].includes(status)) return "recuperada";
  if (["pronta_enviar_vendedor", "enviada_vendedor", "proposta_apresentada", "aguardando_transmissao", "atribuida_transmissao", "em_transmissao", "pendencia_transmissao", "transmitida"].includes(status)) return "proposta_enviada";
  if (["em_cotacao"].includes(status)) return "cotacao";
  if (["em_negociacao_seguradora", "pendencia_informacoes", "revisao_solicitada", "em_negociacao"].includes(status)) return "em_negociacao";
  if (["cadastrando", "aguardando_atribuicao", "atribuida_operador"].includes(status)) return "contato_agendado";
  return "a_recuperar"; // negocio_perdido / cancelada → volta a "A Recuperar"
}

// Aba "Recuperação de Perdidas": lista apólices vencidas sem renovação sucessora
// ativa (mesmo cliente + ramo) e rastreia os processos de recontato (Quote com
// origem=renovacao_carteira e prior_policy_number = apólice perdida) por etapa.
export default function LostRenewalsTab({ user, userRole }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [policies, setPolicies] = useState([]);
  const [recoveryQuotes, setRecoveryQuotes] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [vendedorEmail, setVendedorEmail] = useState("");
  const [vendedores, setVendedores] = useState([]);
  const [stageFilter, setStageFilter] = useState("all");
  const [renewalOpen, setRenewalOpen] = useState(false);
  const [prefill, setPrefill] = useState(null);
  const [sortKey, setSortKey] = useState("nextRenewal");
  const [sortDir, setSortDir] = useState("asc");

  const handleSort = (key) => {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const isOperator = userRole === "master" || userRole === "backoffice";
  const isMaster = userRole === "master";
  const isSeller = userRole === "vendedor" || userRole === "preposto";
  const isMine = (p) => !!user?.email && p.salesperson_email === user.email;

  const load = async () => {
    setLoading(true);
    try {
      const [pol, cls, quotes] = await Promise.all([
        base44.entities.Policy.list("-end_date", 500),
        base44.entities.Client.list("-name", 300),
        base44.entities.Quote.list("-created_date", 300),
      ]);
      setPolicies(pol || []);
      setClients(cls || []);
      setRecoveryQuotes((quotes || []).filter((q) => q.origem === "renovacao_carteira"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  useEffect(() => {
    const unsubPol = base44.entities.Policy.subscribe(() => { load(); });
    const unsubQuote = base44.entities.Quote.subscribe(() => { load(); });
    return () => { unsubPol(); unsubQuote(); };
  }, []);

  useEffect(() => {
    if (!isOperator) return;
    base44.functions.invoke("listUsersByRole", { role: "vendedor" })
      .then((res) => setVendedores(res.data?.users || []))
      .catch(() => {});
  }, [isOperator]);

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const ninetyDaysAgo = useMemo(() => { const d = new Date(today); d.setDate(d.getDate() - 90); return d; }, [today]);

  const activePolicies = policies.filter((p) => {
    const end = parseLocalDate(p.end_date);
    return p.status === "active" && end && end >= today;
  });

  const lostPolicies = policies.filter((p) => {
    const end = parseLocalDate(p.end_date);
    const expired = (end && end < today) || p.status === "expired" || (p.status || "").startsWith("cancelada");
    if (!expired) return false;
    const hasSuccessor = activePolicies.some((a) =>
      a.client_id && a.client_id === p.client_id &&
      (a.insurance_line || "") === (p.insurance_line || "") &&
      a.id !== p.id
    );
    return !hasSuccessor;
  });

  // Índice de recontato por número de apólice anterior
  const recoveryByPolicy = useMemo(() => {
    const map = new Map();
    recoveryQuotes.forEach((q) => {
      if (!q.prior_policy_number) return;
      const existing = map.get(q.prior_policy_number);
      if (!existing || new Date(q.created_date || 0) > new Date(existing.created_date || 0)) {
        map.set(q.prior_policy_number, q);
      }
    });
    return map;
  }, [recoveryQuotes]);

  // Linhas unificadas: apólice perdida + Quote de recontato (se houver)
  const rows = useMemo(() => {
    // Linhas baseadas em apólices vencidas cadastradas no sistema (Policy)
    const policyRows = lostPolicies.map((p) => {
      const rq = recoveryByPolicy.get(p.policy_number) || null;
      const stage = rq ? quoteToStage(rq.status) : "a_recuperar";
      const recoveredAt = rq?.effectuated_at || rq?.policy_issued_at || null;
      const recoveryDays = rq && recoveredAt && p.end_date
        ? Math.round((parseLocalDate(recoveredAt) - parseLocalDate(p.end_date)) / DAY_MS)
        : null;
      const nextRenewal = computeNextRenewal(p.end_date);
      return { policy: p, quote: rq, stage, recoveredAt, recoveryDays, nextRenewal };
    });

    // Recuperações representadas apenas por Quote de carteira (apólice anterior
    // já vencida, sem apólice cadastrada no sistema). Apenas processos abertos —
    // os fechados continuam no arquivo da aba Carteira, sem duplicidade.
    const coveredNums = new Set(lostPolicies.map((p) => p.policy_number));
    const seenKeys = new Set();
    const quoteRows = [];
    recoveryQuotes.forEach((q) => {
      if (CLOSED_STATUSES.includes(q.status)) return;
      const end = parseLocalDate(q.prior_coverage_end);
      if (!end || end >= today) return;
      if (q.prior_policy_number && coveredNums.has(q.prior_policy_number)) return;
      const key = q.prior_policy_number || ("id:" + q.id);
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      const synth = {
        id: "quote:" + q.id,
        policy_number: q.prior_policy_number || "",
        client_name: q.client_name || "",
        client_id: q.client_id || "",
        insurance_line: q.type || "",
        insurer: q.prior_insurer || "",
        end_date: q.prior_coverage_end || "",
        start_date: q.prior_coverage_start || "",
        premium: q.prior_premium || 0,
        salesperson_email: q.salesperson_email || "",
        salesperson_name: q.salesperson_name || "",
        status: "expired",
      };
      quoteRows.push({ policy: synth, quote: q, stage: quoteToStage(q.status), recoveredAt: q.effectuated_at || q.policy_issued_at || null, recoveryDays: null, nextRenewal: computeNextRenewal(synth.end_date) });
    });

    return [...policyRows, ...quoteRows];
  }, [lostPolicies, recoveryByPolicy, recoveryQuotes, today]);

  const cpfByClient = (id) => clients.find((c) => c.id === id)?.cpf_cnpj || "";

  const term = search.trim().toLowerCase();
  const filtered = rows
    .filter((r) => {
      if (isSeller) {
        const mine = isMine(r.policy) || (r.quote && [r.quote.preposto_email, r.quote.preposto1_vendedor_email, r.quote.preposto2_vendedor_email].includes(user?.email));
        if (!mine) return false;
      }
      if (vendedorEmail && r.policy.salesperson_email !== vendedorEmail) return false;
      if (stageFilter !== "all" && r.stage !== stageFilter) return false;
      const p = r.policy, q = r.quote;
      if (!term) return true;
      return [p.policy_number, q?.process_number, p.client_name, p.insurer, p.insurance_line, p.salesperson_name, p.salesperson_email]
        .some((v) => v && v.toLowerCase().includes(term));
    })
    .sort((a, b) => {
      let av, bv;
      switch (sortKey) {
        case "cliente": av = (a.policy.client_name || "").toLowerCase(); bv = (b.policy.client_name || "").toLowerCase(); break;
        case "vigencia": av = parseLocalDate(a.policy.end_date)?.getTime() || 0; bv = parseLocalDate(b.policy.end_date)?.getTime() || 0; break;
        case "nextRenewal": av = a.nextRenewal?.getTime() || 0; bv = b.nextRenewal?.getTime() || 0; break;
        case "premium": av = a.policy.premium || 0; bv = b.policy.premium || 0; break;
        case "vendedor": av = (a.policy.salesperson_name || a.policy.salesperson_email || "").toLowerCase(); bv = (b.policy.salesperson_name || b.policy.salesperson_email || "").toLowerCase(); break;
        default: av = 0; bv = 0;
      }
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

  // KPIs de recuperação
  const perdidas90 = rows.filter((r) => {
    const end = parseLocalDate(r.policy.end_date);
    return end && end >= ninetyDaysAgo && end <= today;
  }).length;
  const premioPerdido = rows.reduce((s, r) => s + (r.policy.premium || 0), 0);
  const emRecuperacao = rows.filter((r) => r.stage !== "a_recuperar" && r.stage !== "recuperada").length;

  // Recuperações concluídas computadas a partir de TODOS os recontatos (inclusive
  // os já fechados, que não aparecem na tabela de processos abertos).
  const recuperadasAll = recoveryQuotes
    .map((q) => {
      const recoveredAt = parseLocalDate(q.effectuated_at || q.policy_issued_at);
      if (quoteToStage(q.status) !== "recuperada" || !recoveredAt) return null;
      const priorEnd = parseLocalDate(q.prior_coverage_end);
      const recoveryDays = priorEnd ? Math.round((recoveredAt - priorEnd) / DAY_MS) : null;
      return { recoveredAt, recoveryDays, worked: q.worked_commission || 0 };
    })
    .filter(Boolean);
  const inLast90 = (d) => d && d >= ninetyDaysAgo && d <= today;
  const recuperadas90 = recuperadasAll.filter((r) => inLast90(r.recoveredAt)).length;
  const comissaoRecuperada = recuperadasAll
    .filter((r) => inLast90(r.recoveredAt))
    .reduce((s, r) => s + (r.worked || 0), 0);
  const taxaRecuperacao = (recuperadasAll.length + rows.length) > 0
    ? Math.round((recuperadasAll.length / (recuperadasAll.length + rows.length)) * 100)
    : null;
  const tempos = recuperadasAll.map((r) => r.recoveryDays).filter((v) => v !== null && v >= 0);
  const tempoMedio = tempos.length > 0 ? Math.round(tempos.reduce((s, v) => s + v, 0) / tempos.length) : null;
  const pctEmRecuperacao = rows.length > 0 ? Math.round((emRecuperacao / rows.length) * 100) : 0;

  const kpiCards = [
    { icon: XCircle, label: "Renovações Perdidas", value: loading ? "…" : perdidas90, sub: "últimos 90 dias", color: "text-destructive bg-destructive/10" },
    { icon: CircleDollarSign, label: "Prêmio Perdido", value: loading ? "…" : fmt(premioPerdido), sub: "valor potencial", color: "text-destructive bg-destructive/10" },
    { icon: RotateCcw, label: "Em Recuperação", value: loading ? "…" : emRecuperacao, sub: `${pctEmRecuperacao}% do total`, color: "text-chart-3 bg-chart-3/10" },
    { icon: CheckCircle2, label: "Recuperadas", value: loading ? "…" : recuperadas90, sub: "últimos 90 dias", color: "text-secondary bg-secondary/10" },
    { icon: Percent, label: "Taxa de Recuperação", value: loading ? "…" : (taxaRecuperacao === null ? "—" : `${taxaRecuperacao}%`), sub: "sobre o total de perdidas", color: "text-chart-4 bg-chart-4/10" },
    { icon: TrendingUp, label: "Comissão Recuperada", value: loading ? "…" : fmt(comissaoRecuperada), sub: "últimos 90 dias", color: "text-secondary bg-secondary/10" },
    { icon: Timer, label: "Tempo Médio de Recuperação", value: loading ? "…" : (tempoMedio === null ? "—" : `${tempoMedio} dias`), sub: "média geral", color: "text-primary bg-primary/10" },
  ];

  // Comissão Recuperada é visível apenas para master; prêmio/comissão ocultos
  // para vendedores (veem apenas processos, sem informações financeiras).
  const visibleKpis = kpiCards.filter((k) => {
    if (k.label === "Comissão Recuperada" && !isMaster) return false;
    if ((k.label === "Prêmio Perdido" || k.label === "Comissão Recuperada") && isSeller && !isMaster) return false;
    return true;
  });

  // Contadores por etapa para as sub-pills
  const stageCounts = useMemo(() => {
    const counts = Object.fromEntries(STAGES.map((s) => [s.key, 0]));
    rows.forEach((r) => { counts[r.stage] = (counts[r.stage] || 0) + 1; });
    return counts;
  }, [rows]);

  const handleStartRecontact = (p) => {
    setPrefill({
      type: p.insurance_line || "",
      client_id: p.client_id || "",
      client_name: p.client_name || "",
      client_cpf_cnpj: cpfByClient(p.client_id) || "",
      salesperson_email: p.salesperson_email || "",
      prior_policy_number: p.policy_number || "",
      prior_insurer: p.insurer || "",
      prior_coverage_start: (p.start_date || "").slice(0, 10),
      prior_coverage_end: (p.end_date || "").slice(0, 10),
      prior_premium: p.premium || 0,
    });
    setRenewalOpen(true);
  };

  const handleNewRecovery = () => {
    setPrefill(null);
    setRenewalOpen(true);
  };

  const handleCreated = async (data) => {
    try {
      const res = await base44.functions.invoke("quoteProcessAction", { action: "create", ...data });
      if (res.data?.quote) {
        toast({ title: "Renovação criada", description: `Processo ${res.data.quote.process_number || ""} aberto para recontato.` });
        setRenewalOpen(false);
        setPrefill(null);
        navigate(`/quote-process?id=${res.data.quote.id}`);
      }
    } catch (e) {
      toast({ title: "Erro ao criar renovação", description: e.message || "Tente novamente.", variant: "destructive" });
    }
  };

  const handleExport = () => {
    const rowsOut = filtered.map((r) => {
      const base = {
        "Processo": r.quote?.process_number || "",
        "Apólice Ant.": r.policy.policy_number || "",
        "Cliente": r.policy.client_name || "",
        "Ramo": r.policy.insurance_line || "",
        "Seguradora Ant.": r.policy.insurer || "",
        "Vigência Anterior": (() => {
          const s = parseLocalDate(r.policy.start_date), e = parseLocalDate(r.policy.end_date);
          return s && e ? `${s.toLocaleDateString("pt-BR")} → ${e.toLocaleDateString("pt-BR")}` : e ? e.toLocaleDateString("pt-BR") : "";
        })(),
        "Próxima Renovação": (() => {
          const e = parseLocalDate(r.policy.end_date);
          if (!e) return "";
          const n = new Date(e.getFullYear() + 1, e.getMonth(), e.getDate());
          return n.toLocaleDateString("pt-BR");
        })(),
        "Vendedor": r.policy.salesperson_name || r.policy.salesperson_email || "",
        "Etapa": STAGE_BY_KEY[r.stage]?.label || "",
        "Status": r.quote?.status || r.policy.status || "",
      };
      if (!isSeller) base["Prêmio Perdido"] = r.policy.premium || 0;
      return base;
    });
    exportToCsv(`recuperacao_perdidas_${new Date().toISOString().slice(0, 10)}.csv`, rowsOut);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
        {visibleKpis.map((k) => (
          <div key={k.label} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${k.color}`}>
              <k.icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground leading-tight">{k.label}</p>
              <p className="text-lg font-heading font-bold text-foreground truncate">{k.value}</p>
              <p className="text-[10px] text-muted-foreground/80 leading-tight">{k.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Sub-pills por etapa */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setStageFilter("all")}
          className={`px-3 h-8 rounded-lg text-xs font-medium border transition-colors ${
            stageFilter === "all" ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border hover:text-foreground"
          }`}
        >
          Todas ({rows.length})
        </button>
        {STAGES.map((s) => (
          <button
            key={s.key}
            onClick={() => setStageFilter(s.key)}
            className={`px-3 h-8 rounded-lg text-xs font-medium border transition-colors ${
              stageFilter === s.key ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border hover:text-foreground"
            }`}
          >
            {s.label} ({stageCounts[s.key] || 0})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar apólice, processo, cliente, seguradora..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
          </div>
          {isOperator && (
            <Select value={vendedorEmail || "all"} onValueChange={(v) => setVendedorEmail(v === "all" ? "" : v)}>
              <SelectTrigger className="w-56 h-9 text-sm bg-muted/40"><SelectValue placeholder="Todos os vendedores" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os vendedores</SelectItem>
                {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Exportar
          </Button>
          <Button onClick={handleNewRecovery} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova Recuperação
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl py-14 text-center">
          <p className="text-sm text-muted-foreground">Nenhuma renovação perdida para recuperar.</p>
          <p className="text-xs text-muted-foreground mt-1">Apólices vencidas sem renovação aparecerão aqui para recontato.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">Processo</th>
                  <SortableTh label="Cliente" sortKey="cliente" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">Ramo</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">Seguradora Ant.</th>
                  <SortableTh label="Vigência Anterior" sortKey="vigencia" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                  <SortableTh label="Próxima Renovação" sortKey="nextRenewal" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                  {!isSeller && <SortableTh label="Prêmio Perdido" sortKey="premium" activeKey={sortKey} direction={sortDir} onSort={handleSort} align="left" />}
                  <SortableTh label="Vendedor" sortKey="vendedor" activeKey={sortKey} direction={sortDir} onSort={handleSort} />
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">Etapa</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const p = r.policy, q = r.quote;
                  const stageInfo = STAGE_BY_KEY[r.stage];
                  const priorStart = parseLocalDate(p.start_date);
                  const priorEnd = parseLocalDate(p.end_date);
                  const nextRenewal = r.nextRenewal;
                  const daysToNext = nextRenewal ? Math.round((nextRenewal - today) / DAY_MS) : null;
                  return (
                    <tr
                      key={p.id}
                      className="border-b border-border/50 transition-colors cursor-pointer hover:bg-muted/20"
                      onClick={() => q ? navigate(`/quote-process?id=${q.id}`) : navigate(`/gestao-apolices/${p.id}`)}
                    >
                      <td className="px-4 py-3 text-xs font-mono whitespace-nowrap">
                        {q ? `#${q.process_number || "-"}` : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{p.client_name || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{p.insurance_line || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{p.insurer || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {priorStart && priorEnd
                          ? `${priorStart.toLocaleDateString("pt-BR")} → ${priorEnd.toLocaleDateString("pt-BR")}`
                          : priorEnd ? priorEnd.toLocaleDateString("pt-BR") : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                        {nextRenewal ? nextRenewal.toLocaleDateString("pt-BR") : "-"}
                        {daysToNext !== null && (
                          <span className={`ml-1 text-[10px] ${daysToNext < 0 ? "text-destructive" : daysToNext <= 30 ? "text-amber-500" : "text-muted-foreground"}`}>
                            {daysToNext < 0 ? `${Math.abs(daysToNext)}d atrás` : `${daysToNext}d`}
                          </span>
                        )}
                      </td>
                      {!isSeller && <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">{fmt(p.premium)}</td>}
                      <td className="px-4 py-3 text-xs">{p.salesperson_name || p.salesperson_email || "-"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${stageInfo.color}`}>
                          {stageInfo.label}
                        </span>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={q?.status || p.status || ""} /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {r.stage === "a_recuperar" && (
                            <Button
                              size="sm"
                              className="h-7 px-2 gap-1 bg-primary text-primary-foreground hover:bg-primary/90"
                              onClick={() => handleStartRecontact(p)}
                              title="Abrir nova renovação de carteira para recontato"
                            >
                              <RotateCcw className="h-3 w-3" /> Recontato
                            </Button>
                          )}
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <NewWalletRenewalDialog
        open={renewalOpen}
        onOpenChange={(o) => { setRenewalOpen(o); if (!o) setPrefill(null); }}
        onCreated={handleCreated}
        isOperator={isOperator}
        prefill={prefill}
        mode="recuperacao"
      />
    </div>
  );
}