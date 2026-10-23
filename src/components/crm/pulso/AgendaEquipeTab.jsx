import { useMemo, useState } from "react";
import { CalendarPlus, MapPin, Phone, MessageCircle, ListTodo, Clock, CheckCircle2, CalendarClock, AlertTriangle, RotateCcw, ExternalLink } from "lucide-react";
import { crmToday } from "@/lib/crmWorkspace";
import { normalizeStage } from "@/lib/crmStageMap";

const DOW = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const DOW_LONG = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
export const startOfWeek = (d) => { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); x.setHours(0, 0, 0, 0); return x; };
const sameDay = (a, b) => a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
const dateStr = (d) => d.toISOString().slice(0, 10);

const TIPO_META = {
  visita: { icon: MapPin, label: "Visita" },
  contato: { icon: Phone, label: "Contato" },
  tarefa: { icon: ListTodo, label: "Tarefa" },
};

// Situação da atividade — diferencia agendado, retorno previsto (do cadastro,
// sem compromisso confirmado), concluída, vencida e reagendada/cancelada.
function situacaoOf(t, dayStr, today) {
  if (t.completed) return "concluida";
  const hasResched = (t.reschedule_history || []).length > 0;
  if (hasResched) return "reagendada";
  return dayStr < today ? "vencida" : "agendado";
}
const SIT_STYLE = {
  agendado: { dot: "bg-primary", label: "Agendado" },
  vencida: { dot: "bg-red-500", label: "Vencida" },
  concluida: { dot: "bg-emerald-500", label: "Concluída" },
  reagendada: { dot: "bg-amber-500", label: "Reagendada" },
  retorno: { dot: "bg-violet-500", label: "Retorno previsto" },
};

// Agenda da equipe — grade semanal com vendedores nas linhas e dias nas
// colunas. Derivada das tarefas (compromissos) e dos retornos previstos no
// cadastro (next_followup sem compromisso). Reaproveita os mesmos dados.
export default function AgendaEquipeTab({ tasks, opps, weekRef, setWeekRef, seller, vendedorOptions, onOpenTask, onOpenOpp, onReschedule, onAgendar }) {
  const today = crmToday();
  const [fTipo, setFTipo] = useState("all");
  const [fSit, setFSit] = useState("all");

  const rows = useMemo(() => {
    if (seller) {
      const v = vendedorOptions.find((x) => x.email === seller);
      return [{ email: seller, label: v?.label || seller }];
    }
    return vendedorOptions.map((v) => ({ email: v.email, label: v.label }));
  }, [seller, vendedorOptions]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const x = new Date(weekRef); x.setDate(weekRef.getDate() + i); return x; }), [weekRef]);

  const move = (n) => { const x = new Date(weekRef); x.setDate(x.getDate() + n * 7); setWeekRef(x); };
  const fmtRange = () => `${weekRef.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })} a ${new Date(weekRef.getTime() + 6 * 86400000).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}`;

  const tasksBySellerDay = (email, dayStr) => (tasks || []).filter((t) => t.assignee_email === email && (t.due_date || "").slice(0, 10) === dayStr);
  const retornosBySellerDay = (email, dayStr) => (opps || []).filter((o) => o.salesperson_email === email && (o.next_followup || "").slice(0, 10) === dayStr && !o.is_draft && !o.agenda_concluded);

  const cellItems = (email, dayStr) => {
    const items = [];
    for (const t of tasksBySellerDay(email, dayStr)) {
      const tipo = t.attendance_type || "tarefa";
      const sit = situacaoOf(t, dayStr, today);
      items.push({ kind: "task", tipo, sit, t });
    }
    for (const o of retornosBySellerDay(email, dayStr)) {
      items.push({ kind: "retorno", tipo: "contato", sit: "retorno", o });
    }
    return items.filter((it) => (fTipo === "all" || it.tipo === fTipo) && (fSit === "all" || it.sit === fSit));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Agenda da equipe</p>
          <h2 className="font-heading text-xl font-bold text-foreground">A semana de cada vendedor</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Visitas, contatos e tarefas em uma grade. Retornos previstos no cadastro aparesem como marcação, não como visita confirmada.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => move(-1)} className="h-8 w-8 rounded-md border border-border hover:bg-muted/40">‹</button>
          <span className="text-sm font-medium">{fmtRange()}</span>
          <button onClick={() => move(1)} className="h-8 w-8 rounded-md border border-border hover:bg-muted/40">›</button>
          <button onClick={() => setWeekRef(startOfWeek(new Date()))} className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted/40">Semana atual</button>
        </div>
      </div>

      {/* Filtros por tipo e situação */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Tipo:</span>
        {["all", "visita", "contato", "tarefa"].map((t) => (
          <button key={t} onClick={() => setFTipo(t)} className={`rounded-full border px-3 py-1 text-xs ${fTipo === t ? "bg-foreground text-background border-foreground" : "bg-card border-border hover:bg-muted/60"}`}>{t === "all" ? "Todos" : TIPO_META[t].label}</button>
        ))}
        <span className="text-xs text-muted-foreground ml-2">Situação:</span>
        {["all", "agendado", "vencida", "concluida", "reagendada", "retorno"].map((s) => (
          <button key={s} onClick={() => setFSit(s)} className={`rounded-full border px-3 py-1 text-xs ${fSit === s ? "bg-foreground text-background border-foreground" : "bg-card border-border hover:bg-muted/60"}`}>{s === "all" ? "Todas" : SIT_STYLE[s].label}</button>
        ))}
      </div>

      {/* Grade vendedor × dia — rolagem horizontal no mobile */}
      <div className="rounded-xl border border-border bg-card shadow-soft overflow-x-auto">
        <div className="min-w-[860px]">
          {/* Cabeçalho dias */}
          <div className="grid grid-cols-[160px_repeat(7,minmax(100px,1fr))] border-b border-border bg-muted/30">
            <div className="px-3 py-2 text-[11px] uppercase tracking-wider text-muted-foreground">Vendedor</div>
            {days.map((d, i) => {
              const isToday = sameDay(d, new Date());
              return (
                <div key={i} className={`px-2 py-2 text-center border-l border-border ${isToday ? "bg-primary/10" : ""}`}>
                  <p className="text-[10px] uppercase text-muted-foreground">{DOW[i]}</p>
                  <p className={`text-sm font-semibold ${isToday ? "text-primary" : "text-foreground"}`}>{d.getDate()}</p>
                </div>
              );
            })}
          </div>
          {/* Linhas por vendedor */}
          {rows.map((r) => (
            <div key={r.email} className="grid grid-cols-[160px_repeat(7,minmax(100px,1fr))] border-b border-border last:border-b-0">
              <div className="px-3 py-2 border-r border-border sticky left-0 bg-card">
                <p className="text-sm font-medium text-foreground truncate">{r.label}</p>
              </div>
              {days.map((d, i) => {
                const ds = dateStr(d);
                const items = cellItems(r.email, ds);
                const isToday = sameDay(d, new Date());
                return (
                  <div key={i} className={`px-1.5 py-1.5 border-l border-border min-h-[72px] align-top ${isToday ? "bg-primary/5" : ""}`}>
                    <div className="space-y-1">
                      {items.map((it, idx) => {
                        const Icon = TIPO_META[it.tipo].icon;
                        const sit = SIT_STYLE[it.sit];
                        const isTask = it.kind === "task";
                        const label = isTask ? (it.t.client_name || it.t.title || "Compromisso") : it.o.client_name;
                        const horario = isTask ? (it.t.due_date?.slice(11, 16) || "A combinar") : "A combinar";
                        const obj = isTask ? (it.t.title || "") : (it.o.next_action || "Retorno previsto");
                        // Prospect vinculado à atividade: tarefas trazem opportunity_id;
                        // retornos previstos já são a própria oportunidade (clique principal abre a ficha).
                        const linkedOpp = isTask ? (opps || []).find((o) => o.id === it.t.opportunity_id) : null;
                        return (
                          <div
                            key={idx}
                            onClick={() => isTask ? onOpenTask(it.t) : onOpenOpp(it.o)}
                            title={`${TIPO_META[it.tipo].label} · ${sit.label}${obj ? " · " + obj : ""}`}
                            className={`w-full text-left rounded-md border px-1.5 py-1 text-[11px] leading-tight transition-colors cursor-pointer ${it.sit === "concluida" ? "border-emerald-200 bg-emerald-50/60 line-through opacity-80" : it.sit === "vencida" ? "border-red-200 bg-red-50/50 hover:border-red-300" : it.sit === "reagendada" ? "border-amber-200 bg-amber-50/50" : it.sit === "retorno" ? "border-violet-200 bg-violet-50/40 hover:border-violet-300" : "border-border hover:border-primary/40 hover:bg-primary/5"}`}
                          >
                            <div className="flex items-center gap-1">
                              <Icon className="h-3 w-3 shrink-0 text-muted-foreground" />
                              <span className="truncate font-medium text-foreground">{label}</span>
                            </div>
                            <div className="flex items-center gap-1 mt-0.5">
                              <span className={`h-1.5 w-1.5 rounded-full ${sit.dot}`} />
                              <span className="text-muted-foreground truncate">{horario}{obj ? ` · ${obj}` : ""}</span>
                            </div>
                            {linkedOpp && (
                              <button
                                onClick={(e) => { e.stopPropagation(); onOpenOpp(linkedOpp); }}
                                className="mt-1 inline-flex items-center gap-1 text-primary hover:underline"
                              >
                                <ExternalLink className="h-3 w-3" /> Abrir prospect
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          {rows.length === 0 && <div className="px-3 py-6 text-sm text-muted-foreground">Nenhum vendedor neste filtro.</div>}
        </div>
      </div>

      {/* Legenda + rota do dia (mobile-friendly) */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        {Object.entries(SIT_STYLE).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${v.dot}`} /> {v.label}</span>
        ))}
        <span className="inline-flex items-center gap-1.5"><Clock className="h-3 w-3" /> Sem horário mostra “A combinar”.</span>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 shadow-soft">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-foreground">Atalhos</p>
          <button onClick={onAgendar} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted/40"><CalendarPlus className="h-4 w-4" /> Novo agendamento</button>
        </div>
        <p className="text-xs text-muted-foreground">Clique em uma atividade para registrar o resultado, reagendar (preservando a data anterior e o motivo) ou abrir o cadastro do lead. Um retorno previsto no cadastro não é uma visita confirmada.</p>
      </div>
    </div>
  );
}