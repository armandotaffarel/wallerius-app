import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  Building2, Plus, Search, List, Columns3, AlertTriangle, FileCheck2,
  CalendarClock, Users, ShieldQuestion, FileWarning, Inbox, Trophy, RotateCw,
  AlarmClock, Lock, GripVertical, ArrowUp, ArrowDown, ArrowUpDown
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import PageHeader from "@/components/shared/PageHeader";
import StatCard from "@/components/shared/StatCard";
import RenovationFormDialog from "@/components/renovation/RenovationFormDialog";
import DemandRescheduleDialog from "@/components/renovation/DemandRescheduleDialog";
import {
  ETAPAS, ETAPA_LABEL, ETAPA_KEYS, BLOQUEIO_LABEL, FAIXAS, STATUS_GERAL,
  daysRemaining, faixaOf, fmtDate, fmtDateTime, fmtBRL
} from "@/lib/renovationConstants";

const priorityColor = {
  baixa: "text-muted-foreground", media: "text-chart-3", alta: "text-chart-4", urgente: "text-destructive",
};

const kpiBadge = (n, color = "primary") =>
  n > 0 ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground";

const countPropostas = (r) => (r.mercado_segurador || []).filter((m) => m.status === "proposta_recebida").length;
const countQarPendentes = (r) => (r.qar_items || []).filter((q) => ["pendente", "em_andamento", "desatualizado"].includes(q.status)).length;
const countQarTotal = (r) => (r.qar_items || []).length;

export default function RenovationList() {
  const { user } = useOutletContext() || {};
  const navigate = useNavigate();
  const TODAY = new Date().toISOString().slice(0, 10);
  const _wk = new Date(); _wk.setDate(_wk.getDate() + 7);
  const WEEK_END = _wk.toISOString().slice(0, 10);
  const [loading, setLoading] = useState(true);
  const [renovations, setRenovations] = useState([]);
  const [clients, setClients] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [insurers, setInsurers] = useState([]);
  const [insuranceLines, setInsuranceLines] = useState([]);
  const [users, setUsers] = useState([]);
  const [view, setView] = useState("lista"); // lista | kanban
  const [search, setSearch] = useState("");
  const [faixaFilter, setFaixaFilter] = useState(null);
  const [kpiFilter, setKpiFilter] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ativo");
  const [createOpen, setCreateOpen] = useState(false);
  const [sortKey, setSortKey] = useState(null); // due_date | prazo_resolucao | days | null
  const [sortDir, setSortDir] = useState("asc"); // asc | desc
  const [reschedule, setReschedule] = useState(null); // {id, clientName, processNumber, date}

  const { toast } = useToast();

  const onSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const setPrazo = async (id, date) => {
    try {
      await base44.entities.Renovation.update(id, {
        prazo_resolucao: date,
        last_movement_at: new Date().toISOString(),
      });
      toast({ title: "Demanda atualizada", description: `Prazo de resolução definido para ${fmtDate(date)}.` });
      await load();
    } catch (e) {
      toast({ title: "Erro ao atualizar demanda", description: e?.message || "Falha ao salvar.", variant: "destructive" });
    }
  };

  // Drag de um processo para um painel de demanda (hoje | semana)
  const handleDropDemand = (id, target) => {
    const r = enriched.find((x) => x.id === id);
    if (!r) return;
    if (target === "hoje") {
      setPrazo(id, TODAY);
      return;
    }
    // semana: abre popup para escolher a data
    let def = r.prazo_resolucao || "";
    if (!def) {
      const d = new Date(); d.setDate(d.getDate() + 2);
      let iso = d.toISOString().slice(0, 10);
      if (iso > WEEK_END) iso = WEEK_END;
      def = iso;
    }
    setReschedule({ id, clientName: r.client_name, processNumber: r.process_number, date: def });
  };

  const confirmReschedule = async (id, date) => {
    setReschedule(null);
    await setPrazo(id, date);
  };

  const load = async () => {
    setLoading(true);
    try {
      const [rens, cls, pols, ins, lines, us] = await Promise.all([
        base44.entities.Renovation.list("-created_date", 2000),
        base44.entities.Client.list("-created_date", 500).catch(() => []),
        base44.entities.Policy.list("-created_date", 500).catch(() => []),
        base44.entities.Insurer.filter({ active: true }).catch(() => []),
        base44.entities.InsuranceLine.filter({ active: true }).catch(() => []),
        base44.entities.User.list("-created_date", 200).catch(() => []),
      ]);
      setRenovations(rens || []);
      setClients(cls || []);
      setPolicies(pols || []);
      setInsurers(ins || []);
      setInsuranceLines(lines || []);
      setUsers(us || []);
    } catch (e) {
      console.error("erro carg renovation", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const enriched = useMemo(() => renovations.map((r) => ({
    ...r,
    days: daysRemaining(r.due_date),
    propostas: countPropostas(r),
    qarPend: countQarPendentes(r),
    qarTotal: countQarTotal(r),
  })), [renovations]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return enriched.filter((r) => {
      if (statusFilter !== "all" && r.status_geral !== statusFilter) return false;
      if (faixaFilter) {
        const f = faixaOf(r.days);
        if (!f || f.key !== faixaFilter) return false;
      }
      if (kpiFilter) {
        if (kpiFilter === "vencidos30" && !(r.days >= 0 && r.days <= 30)) return false;
        if (kpiFilter === "atrasados" && !(r.days < 0)) return false;
        if (kpiFilter === "qar_pendentes" && r.qarPend === 0) return false;
        if (kpiFilter === "pendencia_cliente" && r.bloqueio !== "aguardando_cliente") return false;
        if (kpiFilter === "pendencia_seguradora" && r.bloqueio !== "aguardando_seguradora") return false;
        if (kpiFilter === "sem_proposta" && !(r.propostas === 0 && !["renovado", "nao_renovado", "cancelado"].includes(r.etapa))) return false;
        if (kpiFilter === "propostas_recebidas" && r.propostas === 0) return false;
        if (kpiFilter === "hoje" && r.prazo_resolucao !== TODAY) return false;
        if (kpiFilter === "semana" && !(r.prazo_resolucao && r.prazo_resolucao >= TODAY && r.prazo_resolucao <= WEEK_END)) return false;
        if (kpiFilter === "renovados_mes") {
          const m = (r.last_movement_at || "").slice(0, 7);
          const cur = new Date().toISOString().slice(0, 7);
          if (!(r.status_geral === "renovado" && m === cur)) return false;
        }
      }
      if (s) {
        const blob = `${r.process_number} ${r.client_name} ${r.policy_number} ${r.insurer}`.toLowerCase();
        if (!blob.includes(s)) return false;
      }
      return true;
    });
  }, [enriched, search, faixaFilter, kpiFilter, statusFilter]);

  // Aplicar ordenação clicada nos cabeçalhos (vencimento, prazo rés., dias rest.)
  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const dir = sortDir === "asc" ? 1 : -1;
    const val = (r) => (sortKey === "days" ? (r.days == null ? Infinity : r.days) : (r[sortKey] || ""));
    return [...filtered].sort((a, b) => {
      const av = val(a), bv = val(b);
      if (av === bv) return 0;
      return av > bv ? dir : -dir;
    });
  }, [filtered, sortKey, sortDir]);

  const isActive = (r) => r.status_geral === "ativo";

  const kpis = useMemo(() => {
    const active = enriched.filter(isActive);
    return {
      ativos: active.length,
      venc30: active.filter((r) => r.days >= 0 && r.days <= 30).length,
      atrasados: active.filter((r) => r.days < 0).length,
      qarPend: active.reduce((a, r) => a + r.qarPend, 0),
      pendCli: active.filter((r) => r.bloqueio === "aguardando_cliente").length,
      pendSeg: active.filter((r) => r.bloqueio === "aguardando_seguradora").length,
      semProposta: active.filter((r) => r.propostas === 0).length,
      propostas: active.reduce((a, r) => a + r.propostas, 0),
      renovadosMes: enriched.filter((r) => {
        const m = (r.last_movement_at || "").slice(0, 7);
        return r.status_geral === "renovado" && m === new Date().toISOString().slice(0, 7);
      }).length,
    };
  }, [enriched]);

  const faixaCounts = useMemo(() => {
    const active = enriched.filter(isActive);
    const counts = Object.fromEntries(FAIXAS.map((f) => [f.key, 0]));
    for (const r of active) {
      const f = faixaOf(r.days);
      if (f) counts[f.key] = (counts[f.key] || 0) + 1;
    }
    return counts;
  }, [enriched]);

  const demandToday = useMemo(
    () => enriched.filter((r) => r.status_geral === "ativo" && r.prazo_resolucao === TODAY).slice(0, 20),
    [enriched, TODAY]
  );
  const demandWeek = useMemo(
    () => enriched
      .filter((r) => r.status_geral === "ativo" && r.prazo_resolucao && r.prazo_resolucao >= TODAY && r.prazo_resolucao <= WEEK_END && r.prazo_resolucao !== TODAY)
      .sort((a, b) => (a.prazo_resolucao || "").localeCompare(b.prazo_resolucao || ""))
      .slice(0, 30),
    [enriched, TODAY, WEEK_END]
  );

  const clearFilters = () => { setFaixaFilter(null); setKpiFilter(null); setSearch(""); };

  if (user && user.role !== "master") {
    return (
      <div className="space-y-6">
        <PageHeader title="Renovações Empresariais" subtitle="Acesso restrito a gestores Master" />
        <div className="flex flex-col items-center justify-center h-72 gap-3 text-center">
          <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center">
            <Lock className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="text-sm font-semibold">Acesso restrito</p>
          <p className="text-xs text-muted-foreground max-w-md">
            Apenas gestores Master podem visualizar e operar as Renovações Empresariais. Todas as informações deste módulo ficam isoladas dos demais usuários.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Renovações Empresariais"
        subtitle="Controle operacional de cotações e renovações de seguros empresariais (até 120 dias antes do vencimento)"
      >
        <Button onClick={() => setCreateOpen(true)} size="sm">
          <Plus className="h-4 w-4" /> Novo processo
        </Button>
      </PageHeader>

      {/* Cards operacionais — todos clicáveis filtram a tabela */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <button onClick={() => { setKpiFilter(null); setFaixaFilter(null); }} className="text-left">
          <StatCard icon={Building2} label="Processos ativos" value={kpis.ativos} sub="total em andamento" color="primary" />
        </button>
        <button onClick={() => setKpiFilter("venc30")} className="text-left">
          <StatCard icon={CalendarClock} label="Venc. até 30 dias" value={kpis.venc30} sub="atenção imediata" color="chart3" />
        </button>
        <button onClick={() => setKpiFilter("atrasados")} className="text-left">
          <StatCard icon={AlertTriangle} label="Atrasados" value={kpis.atrasados} sub="vencimento ultrapassado" color="destructive" />
        </button>
        <button onClick={() => setKpiFilter("qar_pendentes")} className="text-left">
          <StatCard icon={FileWarning} label="QARs pendentes" value={kpis.qarPend} sub="itens em aberto" color="chart4" />
        </button>
        <button onClick={() => setKpiFilter("pendencia_cliente")} className="text-left">
          <StatCard icon={Users} label="Pendências c/ clientes" value={kpis.pendCli} sub="aguardando cliente" color="chart3" />
        </button>
        <button onClick={() => setKpiFilter("pendencia_seguradora")} className="text-left">
          <StatCard icon={ShieldQuestion} label="Pendências c/ seguradoras" value={kpis.pendSeg} sub="aguardando seguradora" color="chart4" />
        </button>
        <button onClick={() => setKpiFilter("sem_proposta")} className="text-left">
          <StatCard icon={Inbox} label="Sem proposta" value={kpis.semProposta} sub="nenhuma proposta recebida" color="primary" />
        </button>
        <button onClick={() => setKpiFilter("propostas_recebidas")} className="text-left">
          <StatCard icon={FileCheck2} label="Propostas recebidas" value={kpis.propostas} sub="prontas p/ comparativo" color="secondary" />
        </button>
        <button onClick={() => setKpiFilter("renovados_mes")} className="text-left">
          <StatCard icon={Trophy} label="Renovadas no mês" value={kpis.renovadosMes} sub="concluídas" color="secondary" />
        </button>
      </div>

      {/* Demandas — Hoje / Esta semana (zones de arrastar-e-soltar) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DemandPanel
          title="Demandas para HOJE"
          count={demandToday.length}
          items={demandToday}
          onOpen={(rid) => navigate(`/renovacoes-empresariais/${rid}`)}
          onAll={() => setKpiFilter("hoje")}
          onDropRenovation={(id) => handleDropDemand(id, "hoje")}
        />
        <DemandPanel
          title="Demandas da SEMANA"
          count={demandWeek.length}
          range={`${fmtDate(TODAY)} → ${fmtDate(WEEK_END)}`}
          items={demandWeek}
          onOpen={(rid) => navigate(`/renovacoes-empresariais/${rid}`)}
          onAll={() => setKpiFilter("semana")}
          onDropRenovation={(id) => handleDropDemand(id, "semana")}
        />
      </div>

      {/* Faixas de vencimento — clicáveis */}
      <div className="flex flex-wrap gap-2">
        {FAIXAS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFaixaFilter(faixaFilter === f.key ? null : f.key)}
            className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
              faixaFilter === f.key
                ? "bg-primary text-primary-foreground border-primary"
                : f.key === "vencidos" && faixaCounts[f.key] > 0
                  ? "bg-destructive/10 text-destructive border-destructive/30 hover:bg-destructive/15"
                  : "bg-card text-foreground border-border hover:border-primary/40"
            }`}
          >
            {f.label} <span className="ml-1 font-semibold">{faixaCounts[f.key] || 0}</span>
          </button>
        ))}
      </div>

      {/* Filtros + visualização */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nº de processo, cliente, apólice, seguradora..."
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-0.5">
          <button
            onClick={() => setView("lista")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs ${view === "lista" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            <List className="h-3.5 w-3.5" /> Lista
          </button>
          <button
            onClick={() => setView("kanban")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs ${view === "kanban" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            <Columns3 className="h-3.5 w-3.5" /> Kanban
          </button>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-transparent text-sm px-2"
        >
          {STATUS_GERAL.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          <option value="all">Todos os status</option>
        </select>
        {(faixaFilter || kpiFilter || search) && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <RotateCw className="h-3.5 w-3.5" /> Limpar filtros
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : sorted.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-10 text-center text-sm text-muted-foreground">
          Nenhum processo encontrado com os filtros atuais.
        </div>
      ) : view === "lista" ? (
        <div className="bg-card border border-border rounded-xl overflow-x-auto shadow-soft">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border bg-muted/40">
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Cliente</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Processo</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                  <button type="button" onClick={() => onSort("due_date")} className="inline-flex items-center gap-1 hover:text-primary transition-colors">
                    Vencimento
                    {sortKey === "due_date" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                  </button>
                </th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                  <button type="button" onClick={() => onSort("prazo_resolucao")} className="inline-flex items-center gap-1 hover:text-primary transition-colors">
                    Prazo rés.
                    {sortKey === "prazo_resolucao" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                  </button>
                </th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                  <button type="button" onClick={() => onSort("days")} className="inline-flex items-center gap-1 hover:text-primary transition-colors">
                    Dias rest.
                    {sortKey === "days" ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                  </button>
                </th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Etapa</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Bloqueio</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide text-center">QAR</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide text-center">Docs</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide text-center">Seg.</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide text-center">Prop.</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Última mov.</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Próxima ação</th>
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Responsável</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => {
                const docsDone = r.qarTotal > 0 ? Math.round((r.qar_items.filter((q) => q.status === "concluido").length / r.qarTotal) * 100) : 0;
                return (
                  <tr
                    key={r.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/renovation-id", r.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onClick={() => navigate(`/renovacoes-empresariais/${r.id}`)}
                    title="Clique para abrir · Arraste para uma demanda"
                    className="border-b border-border/50 last:border-0 hover:bg-accent/40 cursor-pointer transition-colors"
                  >
                    <td className="px-3 py-2.5 font-medium max-w-[180px] truncate">
                      <span className="inline-flex items-center gap-1.5">
                        <GripVertical className="h-3 w-3 text-muted-foreground/40 shrink-0" />
                        <span className="truncate">{r.client_name || "—"}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-muted-foreground whitespace-nowrap">{r.process_number}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(r.due_date)}</td>
                    <td className={`px-3 py-2.5 whitespace-nowrap font-semibold ${r.prazo_resolucao && r.prazo_resolucao < TODAY ? "text-destructive" : "text-foreground"}`}>{r.prazo_resolucao ? fmtDate(r.prazo_resolucao) : "—"}</td>
                    <td className={`px-3 py-2.5 whitespace-nowrap font-semibold ${r.days < 0 ? "text-destructive" : r.days <= 30 ? "text-chart-3" : "text-foreground"}`}>
                      {r.days === null ? "—" : r.days}
                    </td>
                    <td className="px-3 py-2.5">{ETAPA_LABEL[r.etapa] || r.etapa}</td>
                    <td className="px-3 py-2.5">
                      {r.bloqueio && r.bloqueio !== "sem_bloqueio" ? (
                        <span className="text-chart-4">{BLOQUEIO_LABEL[r.bloqueio] || r.bloqueio}</span>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {r.qarTotal === 0 ? "—" : <span className={r.qarPend > 0 ? kpiBadge(r.qarPend) : "bg-secondary/10 text-secondary"}>{r.qarPend}/{r.qarTotal}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center">{r.qarTotal === 0 ? "—" : `${docsDone}%`}</td>
                    <td className="px-3 py-2.5 text-center">{(r.mercado_segurador || []).length || "—"}</td>
                    <td className="px-3 py-2.5 text-center">{r.propostas > 0 ? <span className="bg-secondary/10 text-secondary rounded px-1.5 py-0.5">{r.propostas}</span> : "—"}</td>
                    <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">{fmtDateTime(r.last_movement_at)}</td>
                    <td className="px-3 py-2.5 max-w-[160px] truncate">
                      {r.next_action ? <>
                        <span className={priorityColor[r.priority] || ""}>{r.next_action}</span>
                        {r.next_action_date && <span className="block text-[10px] text-muted-foreground">{fmtDate(r.next_action_date)}</span>}
                      </> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">{r.responsible_name || r.responsible_email || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <KanbanView renovations={sorted} onOpen={(id) => navigate(`/renovacoes-empresariais/${id}`)} />
      )}

      <RenovationFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={load}
        clients={clients}
        policies={policies}
        insurers={insurers}
        insuranceLines={insuranceLines}
        users={users.length ? users : (user ? [user] : [])}
      />

      <DemandRescheduleDialog
        open={!!reschedule}
        payload={reschedule}
        onClose={() => setReschedule(null)}
        onConfirm={confirmReschedule}
      />
    </div>
  );
}

function KanbanView({ renovations, onOpen }) {
  return (
    <div className="flex gap-3 overflow-x-auto kanban-scrollbar pb-2">
      {ETAPAS.map((e) => {
        const items = renovations.filter((r) => r.etapa === e.key);
        return (
          <div key={e.key} className="min-w-[240px] w-[260px] shrink-0 bg-muted/40 rounded-xl border border-border p-2">
            <div className="flex items-center justify-between px-1.5 py-1 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wide">{e.label}</span>
              <span className="text-[10px] bg-card rounded px-1.5 py-0.5 border border-border">{items.length}</span>
            </div>
            <div className="space-y-2 max-h-[60vh] overflow-y-auto kanban-scrollbar">
              {items.map((r) => (
                <button
                  key={r.id}
                  onClick={() => onOpen(r.id)}
                  className="w-full text-left bg-card border border-border rounded-lg p-2.5 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-medium text-xs truncate">{r.client_name || "—"}</span>
                    <span className={`text-[10px] font-semibold ${r.days < 0 ? "text-destructive" : r.days <= 30 ? "text-chart-3" : "text-muted-foreground"}`}>
                      {r.days === null ? "" : `${r.days}d`}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-muted-foreground mb-1">{r.process_number}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {fmtDate(r.due_date)} · {r.responsible_name || "—"}
                  </div>
                  {r.bloqueio && r.bloqueio !== "sem_bloqueio" && (
                    <div className="mt-1 text-[10px] text-chart-4">{BLOQUEIO_LABEL[r.bloqueio]}</div>
                  )}
                </button>
              ))}
              {items.length === 0 && <div className="text-[10px] text-muted-foreground text-center py-4">vazio</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DemandPanel({ title, count, range, items, onOpen, onAll, onDropRenovation }) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const id = e.dataTransfer.getData("text/renovation-id");
        if (id && onDropRenovation) onDropRenovation(id);
      }}
      className={`bg-card border rounded-xl p-4 transition-colors ${over ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "border-border"}`}
    >
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <AlarmClock className="h-4 w-4 text-primary" /> {title}
        </h3>
        <span className="text-[11px] bg-muted rounded px-2 py-0.5 font-medium">{count}</span>
      </div>
      {range && <p className="text-[11px] text-muted-foreground -mt-1 mb-1">{range}</p>}
      <p className="text-[10px] text-muted-foreground/70 mb-2 flex items-center gap-1">
        <GripVertical className="h-3 w-3" /> Arraste processos da tabela para este painel
      </p>
      {count === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-6">Sem demandas para o período.</p>
      ) : (
        <div className="space-y-1.5 max-h-52 overflow-y-auto kanban-scrollbar">
          {items.map((r) => (
            <div
              key={r.id}
              draggable
              onDragStart={(e) => { e.dataTransfer.setData("text/renovation-id", r.id); e.dataTransfer.effectAllowed = "move"; }}
              onClick={() => onOpen(r.id)}
              className="flex items-center gap-1.5 p-2 rounded-lg border border-border/60 hover:border-primary/40 hover:bg-accent/40 transition-colors cursor-pointer group"
            >
              <GripVertical className="h-3 w-3 text-muted-foreground/40 group-hover:text-primary shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium truncate">{r.client_name || "—"}</span>
                  <span className="text-[10px] font-mono text-muted-foreground">{r.process_number}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-0.5">
                  <span className={`${priorityColor[r.priority] || ""} truncate`}>{r.next_action || "Sem ação definida"}</span>
                  {r.prazo_resolucao && <span className="shrink-0 ml-2 font-semibold text-destructive">{fmtDate(r.prazo_resolucao)}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {count > 0 && (
        <button onClick={onAll} className="mt-2 text-[11px] text-primary hover:underline">
          ver todos no painel →
        </button>
      )}
    </div>
  );
}