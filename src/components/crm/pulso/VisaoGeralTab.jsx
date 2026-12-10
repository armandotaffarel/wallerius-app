import { useState } from "react";
import { Users, CalendarCheck, Layers, AlertTriangle, Settings, Route as RouteIcon, ListChecks, Leaf, CalendarClock, CheckCircle2, StickyNote } from "lucide-react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import CrmRemarcarDialog from "@/components/crm/CrmRemarcarDialog";
import CrmTaskAnotarDialog from "@/components/crm/CrmTaskAnotarDialog";
import { crmToday, terminalStages } from "@/lib/crmWorkspace";
import { normalizeStage } from "@/lib/crmStageMap";

// "PULSO DA OPERAÇÃO" — Visão geral. KPIs e cartões derivados das listas já
// carregadas no escopo do usuário/filtro ativo. Sem nova entidade.
const startOfWeek = (d) => {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7; // SEG = 0
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
};
const endOfWeek = (d) => {
  const x = startOfWeek(d);
  x.setDate(x.getDate() + 6);
  x.setHours(23, 59, 59, 999);
  return x;
};
const fmt = (d) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "/");
const fmtShort = (d) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

function Kpi({ label, value, sub, tone, icon: Icon, accent }) {
  const tones = {
    blue: "border-l-blue-500",
    green: "border-l-emerald-500",
    orange: "border-l-amber-500",
    yellow: "border-l-yellow-500",
  };
  return (
    <div className={`rounded-xl border border-border border-l-4 ${tones[tone]} bg-card p-4 shadow-soft`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="text-2xl font-heading font-bold text-foreground mt-1">{value}</p>
          <p className="text-xs text-muted-foreground mt-1">{sub}</p>
        </div>
        <Icon className="h-5 w-5 text-muted-foreground/70" />
      </div>
    </div>
  );
}

export default function VisaoGeralTab({ opps, tasks, prospectsCount, onOpen, onNewProspect, onAgendar, onTab, onEditTask, onReload }) {
  const { toast } = useToast();
  const hoje = crmToday();
  const [filtroEncontros, setFiltroEncontros] = useState("semana"); // hoje | semana
  const [remarcar, setRemarcar] = useState(null);
  const [anotar, setAnotar] = useState(null);
  const mon = startOfWeek(new Date());
  const sun = endOfWeek(new Date());
  const monStr = mon.toISOString().slice(0, 10);
  const sunStr = sun.toISOString().slice(0, 10);

  const ativas = (opps || []).filter((o) => !terminalStages.includes(o.stage) && !o.agenda_concluded);
  const visitasSemana = (tasks || []).filter((t) => {
    const d = (t.due_date || "").slice(0, 10);
    return d >= monStr && d <= sunStr && !t.completed;
  });
  const visitasHoje = visitasSemana.filter((t) => (t.due_date || "").slice(0, 10) === hoje);
  const visitasRealizadas = (tasks || []).filter((t) => {
    const d = (t.completed ? t.completed_at || t.due_date : t.due_date || "").slice(0, 10);
    return t.completed && d >= monStr && d <= sunStr;
  });
  const retornosVencidosHoje = ativas.filter((o) => {
    const d = (o.next_followup || "").slice(0, 10);
    return d && d <= hoje;
  });

  const equipamentosMapeados = (opps || []).reduce((n, o) => n + ((o.insured_items || []).length), 0);
  const renovacoes60 = (opps || []).filter((o) => {
    const d = (o.current_policy_end_date || "").slice(0, 10);
    if (!d) return false;
    const diff = (new Date(d) - Date.now()) / 86400000;
    return diff >= 0 && diff <= 60;
  }).length;
  const lacunasProtecao = ativas.filter((o) => !o.current_insurer).length;
  const solicitacoesRS = (opps || []).filter((o) => o.quotation_id && ["em_cotacao", "pronto_para_cotar"].includes(normalizeStage(o.stage))).length;
  // Cotações para acompanhar — diferencia solicitações novas da semana da fila acumulada do operacional.
  const cotacoesNovasSemana = (opps || []).filter((o) => { const d = (o.ready_to_quote_at || "").slice(0, 10); return o.quotation_id && d && d >= monStr && d <= sunStr; });
  const filaOperacional = (opps || []).filter((o) => o.quotation_id && ["em_cotacao", "pronto_para_cotar", "aguardando_dados", "diagnostico_risco"].includes(normalizeStage(o.stage)));
  const cotacoesAcompanhar = (opps || []).filter((o) => o.quotation_id && ["proposta_apresentada", "negociacao", "em_cotacao"].includes(normalizeStage(o.stage)));

  // Ordena por urgência: retornos vencidos primeiro (mais atrasado = mais importante),
  // depois os de hoje. Sem data vão para o fim. Limita aos 5 mais importantes.
  const encontrosFiltrados = (filtroEncontros === "hoje" ? visitasHoje : visitasSemana).slice().sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));
  const proximosEncontros = encontrosFiltrados;
  const proximasAcoes = retornosVencidosHoje.slice().sort((a, b) => {
    const aD = (a.next_followup || "").slice(0, 10);
    const bD = (b.next_followup || "").slice(0, 10);
    if (!aD && !bD) return 0;
    if (!aD) return 1;
    if (!bD) return -1;
    return aD.localeCompare(bD); // mais atrasado (data menor) primeiro
  });

  return (
    <div className="space-y-5">
      {/* Pulso + meta semanal */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Pulso da operação</p>
          <h2 className="text-2xl font-heading font-bold text-foreground mt-0.5">Seu comercial, agora.</h2>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3 shadow-soft">
          <div>
            <p className="text-sm font-semibold text-foreground">{visitasRealizadas.length} / 10 visitas</p>
            <p className="text-xs text-muted-foreground">Meta semanal {fmtShort(mon)} a {fmtShort(sun)}.</p>
          </div>
          <Link to="/metas" className="ml-1 text-muted-foreground hover:text-foreground"><Settings className="h-4 w-4" /></Link>
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Prospects na base" value={prospectsCount ?? opps?.length ?? 0} sub="Relacionamentos e contas em acompanhamento" tone="blue" icon={Users} />
        <Kpi label="Visitas agendadas na semana" value={visitasSemana.length} sub={`Semana de ${fmtShort(mon)} a ${fmtShort(sun)}.`} tone="blue" icon={CalendarCheck} />
        <Kpi label="Oportunidades em andamento" value={ativas.length} sub="Prospects aguardando abordagem" tone="green" icon={Layers} />
        <Kpi label="Retornos para hoje ou vencidos" value={proximasAcoes.length} sub="O com prazo vencido" tone="yellow" icon={AlertTriangle} />
      </div>

      {/* NA ESTRADA + NÃO DEIXE ESFRIAR */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-soft flex flex-col h-full">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Na estrada</p>
              <h3 className="font-heading font-semibold text-foreground flex items-center gap-2">Próximos encontros <span className="text-xs rounded-full bg-muted px-2 py-0.5">{proximosEncontros.length}</span></h3>
            </div>
            <button onClick={() => onTab("agenda")} className="text-xs text-primary hover:underline">Ver agenda →</button>
          </div>
          {/* Filtro rápido */}
          <div className="flex items-center gap-1 mb-3">
            <button onClick={() => setFiltroEncontros("hoje")} className={`text-xs rounded-full px-2.5 py-1 border transition-colors ${filtroEncontros === "hoje" ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:bg-muted/40"}`}>Hoje</button>
            <button onClick={() => setFiltroEncontros("semana")} className={`text-xs rounded-full px-2.5 py-1 border transition-colors ${filtroEncontros === "semana" ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:bg-muted/40"}`}>Semana</button>
          </div>
          {proximosEncontros.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-8 h-full min-h-[220px]">
              <RouteIcon className="h-9 w-9 text-indigo-300 mb-2" />
              <p className="font-medium text-foreground">{filtroEncontros === "hoje" ? "Nenhum encontro hoje." : "Seu próximo encontro começa aqui."}</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">Cadastre um prospect e agende a primeira visita. O próximo passo fica sempre à vista.</p>
              <button onClick={onNewProspect} className="mt-4 inline-flex items-center rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted/40">+ Cadastrar primeiro prospect</button>
            </div>
          ) : (
            <ul className="space-y-2">
              {proximosEncontros.slice(0, 8).map((t) => (
                <li key={t.id} className="rounded-lg border border-border/60 p-3 hover:border-primary/40 hover:bg-primary/5 transition-colors group">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-20 shrink-0">{(t.due_date || "").slice(0, 10).split("-").reverse().join("/")} {t.due_date?.slice(11, 16) || ""}</span>
                    <button onClick={() => onEditTask?.(t)} className="flex-1 min-w-0 text-left">
                      <span className="block text-sm font-medium truncate group-hover:text-primary">{t.title || "Compromisso"}</span>
                      <span className="block text-xs text-muted-foreground truncate">{t.client_name || ""}{t.assignee_name ? ` · ${t.assignee_name}` : ""}</span>
                      {t.notes && <span className="block text-[11px] text-muted-foreground/80 truncate mt-0.5">📝 {t.notes}</span>}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => setRemarcar({ type: "task", id: t.id, client_name: t.client_name, current_date: t.due_date })} className="inline-flex items-center justify-center rounded-md border border-border p-1.5 text-foreground hover:bg-muted/40" title="Remarcar"><CalendarClock className="h-3.5 w-3.5" /></button>
                      <button onClick={() => setAnotar(t)} className="inline-flex items-center justify-center rounded-md border border-border p-1.5 text-foreground hover:bg-muted/40" title="Anotar"><StickyNote className="h-3.5 w-3.5" /></button>
                      <button onClick={async () => { try { await base44.entities.Task.update(t.id, { completed: true, completed_at: new Date().toISOString() }); toast({ title: "Encontro concluído" }); onReload?.(); } catch (e) { toast({ title: "Erro", description: e?.message || "", variant: "destructive" }); } }} className="inline-flex items-center justify-center rounded-md border border-border p-1.5 text-foreground hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200" title="Concluir"><CheckCircle2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-soft flex flex-col h-full">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Não deixe esfriar</p>
              <h3 className="font-heading font-semibold text-foreground flex items-center gap-2"><ListChecks className="h-4 w-4" /> Próximas ações</h3>
            </div>
          </div>
          {proximasAcoes.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-8 h-full min-h-[220px]">
              <div className="h-9 w-9 rounded-full bg-emerald-100 flex items-center justify-center mb-2">
                <ListChecks className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="font-medium text-foreground">Tudo em dia por aqui.</p>
              <p className="text-xs text-muted-foreground mt-1">Os retornos de hoje e os vencidos aparecerão nesta lista.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {proximasAcoes.slice(0, 5).map((o) => {
                const d = (o.next_followup || "").slice(0, 10);
                const diasAtraso = d ? Math.max(0, Math.floor((new Date(hoje) - new Date(d)) / 86400000)) : 0;
                const critico = diasAtraso >= 7;
                const hojeFlag = d === hoje;
                return (
                  <li key={o.id}>
                    <button onClick={() => onOpen(o)} className={`w-full text-left flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/30 ${critico ? "border-red-300 bg-red-50/50" : hojeFlag ? "border-amber-200 bg-amber-50/40" : "border-border/60"}`}>
                      <AlertTriangle className={`h-4 w-4 shrink-0 ${critico ? "text-red-500" : "text-amber-500"}`} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium truncate">{o.client_name}</span>
                        <span className="block text-xs text-muted-foreground">{diasAtraso > 0 ? `Retorno há ${diasAtraso}d (${d.split("-").reverse().join("/")})` : `Retorno hoje (${d.split("-").reverse().join("/")})`}</span>
                      </span>
                      {critico && <span className="text-[10px] font-semibold uppercase rounded-full bg-red-100 text-red-700 px-2 py-0.5 shrink-0">Crítico</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-4 rounded-lg bg-primary/5 border border-primary/20 p-3 flex items-start gap-2">
            <Leaf className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground">Uma boa visita tem continuidade. Termine cada conversa com uma próxima ação e uma data combinada.</p>
          </div>
        </div>
      </div>

      {/* Solicitações e cotações para acompanhar — semana vs fila acumulada */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Cotações para acompanhar</p>
            <h3 className="font-heading font-semibold text-foreground">Solicitações e processos do operacional</h3>
          </div>
          <Link to="/processo-cotacao" className="text-xs text-primary hover:underline">Cotações ↗</Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button onClick={() => cotacoesNovasSemana[0] && onOpen(cotacoesNovasSemana[0])} className="text-left rounded-lg border border-border/60 p-3 hover:border-primary/40 hover:bg-primary/5">
            <p className="text-2xl font-heading font-bold text-foreground">{cotacoesNovasSemana.length}</p>
            <p className="text-xs text-muted-foreground">Solicitações novas na semana (pedido ao operacional)</p>
          </button>
          <button onClick={() => filaOperacional[0] && onOpen(filaOperacional[0])} className="text-left rounded-lg border border-border/60 p-3 hover:border-primary/40 hover:bg-primary/5">
            <p className="text-2xl font-heading font-bold text-foreground">{filaOperacional.length}</p>
            <p className="text-xs text-muted-foreground">Fila acumulada do operacional (cotações em andamento, não são novas da semana)</p>
          </button>
          <button onClick={() => cotacoesAcompanhar[0] && onOpen(cotacoesAcompanhar[0])} className="text-left rounded-lg border border-border/60 p-3 hover:border-primary/40 hover:bg-primary/5">
            <p className="text-2xl font-heading font-bold text-foreground">{cotacoesAcompanhar.length}</p>
            <p className="text-xs text-muted-foreground">Propostas/negociações aguardando retorno do cliente</p>
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground mt-2">Uma cotação antiga aguardando tratamento não aparece como solicitação nova da semana. Clique no número para abrir o registro.</p>
      </div>

      {/* Barra de rodapé — indicadores de posição */}
      <div className="rounded-xl border border-border bg-card p-4 grid grid-cols-2 lg:grid-cols-4 gap-4 shadow-soft">
        <div>
          <p className="text-xl font-heading font-bold text-foreground">{equipamentosMapeados}</p>
          <p className="text-xs text-muted-foreground">equipamentos mapeados</p>
        </div>
        <div>
          <p className="text-xl font-heading font-bold text-foreground">{renovacoes60}</p>
          <p className="text-xs text-muted-foreground">renovações em até 60 dias</p>
        </div>
        <div>
          <p className="text-xl font-heading font-bold text-foreground">{lacunasProtecao}</p>
          <p className="text-xs text-muted-foreground">contas com lacunas de proteção informadas</p>
        </div>
        <div>
          <p className="text-xl font-heading font-bold text-foreground">{solicitacoesRS}</p>
          <p className="text-xs text-muted-foreground">solicitações em andamento no operacional</p>
        </div>
      </div>

      <CrmRemarcarDialog open={!!remarcar} onOpenChange={(o) => !o && setRemarcar(null)} target={remarcar} onSaved={() => onReload?.()} />
      <CrmTaskAnotarDialog open={!!anotar} onOpenChange={(o) => !o && setAnotar(null)} task={anotar} onSaved={() => onReload?.()} />
    </div>
  );
}