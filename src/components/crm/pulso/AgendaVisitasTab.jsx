import { useMemo, useState } from "react";
import { CalendarPlus, Calendar as CalIcon, CalendarClock, CheckCircle2, StickyNote, Pencil, MapPin, Route as RouteIcon } from "lucide-react";
import { crmToday } from "@/lib/crmWorkspace";
import CrmRemarcarDialog from "@/components/crm/CrmRemarcarDialog";
import CrmTaskAnotarDialog from "@/components/crm/CrmTaskAnotarDialog";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// 03 — Agenda de visitas. Tira semanal SEG-DOM + detalhe do dia selecionado.
// Derivado da lista de tarefas (compromissos) já carregada no escopo.
const DOW = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const startOfWeek = (d) => { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); x.setHours(0, 0, 0, 0); return x; };
const sameDay = (a, b) => a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
const fmtLong = (d) => d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

export default function AgendaVisitasTab({ tasks, onAgendar, onBackToOverview, onReload, onEditTask }) {
  const { toast } = useToast();
  const [ref, setRef] = useState(() => startOfWeek(new Date()));
  const [selected, setSelected] = useState(() => new Date());
  const [remarcar, setRemarcar] = useState(null);
  const [anotar, setAnotar] = useState(null);
  const today = new Date();

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const x = new Date(ref); x.setDate(ref.getDate() + i); return x; }), [ref]);
  const selStr = selected.toISOString().slice(0, 10);
  const itens = (tasks || []).filter((t) => (t.due_date || "").slice(0, 10) === selStr).sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));

  const move = (n) => { const x = new Date(ref); x.setDate(x.getDate() + n * 7); setRef(x); };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-indigo-100 text-indigo-700 text-xs font-semibold px-2 py-0.5 mb-1">03</span>
          <h2 className="font-heading text-xl font-bold text-foreground">Agenda e compromissos</h2>
          <p className="text-sm text-muted-foreground mt-0.5">A semana, o dia e as atividades combinadas com cada cliente.</p>
        </div>
        <button onClick={onBackToOverview} className="text-sm text-primary hover:underline shrink-0">Visão geral ↗</button>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 shadow-soft space-y-4">
        {/* Rota do dia — compromissos ordenados por horário (antes da grade semanal) */}
        <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
          <div className="flex items-center gap-2 mb-2">
            <RouteIcon className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">Rota do dia</p>
            <span className="text-xs text-muted-foreground">{itens.filter(t => !t.completed).length} agendados</span>
          </div>
          <p className="text-xs text-muted-foreground mb-2">Visitas agendadas em ordem de horário. Confirme o endereço antes de sair.</p>
          {itens.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">Nenhum compromisso agendado para hoje.</p>
          ) : (
            <ol className="space-y-1.5">
              {itens.map((t, idx) => {
                const nome = t.title || "Compromisso";
                const doc = t.client_name && t.client_name !== t.title ? t.client_name : "";
                return (
                  <li key={t.id} className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-primary/10 text-primary font-semibold shrink-0">{idx + 1}</span>
                    <span className="text-muted-foreground w-12 shrink-0">{t.due_date?.slice(11, 16) || "—"}</span>
                    <MapPin className="h-3 w-3 text-muted-foreground/60 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-foreground">{nome}</span>
                      {doc && <span className="block truncate text-muted-foreground">{doc}</span>}
                    </span>
                    {t.completed && <span className="text-emerald-600 shrink-0">✓</span>}
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <button onClick={() => move(-1)} className="h-8 w-8 rounded-md border border-border hover:bg-muted/40">‹</button>
            <span className="text-sm font-medium capitalize">{ref.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</span>
            <button onClick={() => move(1)} className="h-8 w-8 rounded-md border border-border hover:bg-muted/40">›</button>
          </div>
          <button onClick={() => { const m = startOfWeek(new Date()); setRef(m); setSelected(new Date()); }} className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted/40">Semana atual</button>
          <input type="date" value={selected.toISOString().slice(0, 10)} onChange={(e) => { const d = new Date(e.target.value + "T12:00:00"); if (!isNaN(d)) { setRef(startOfWeek(d)); setSelected(d); } }} className="rounded-md border border-border px-2 py-1 text-sm" />
        </div>

        <div className="grid grid-cols-7 gap-2">
          {days.map((d, i) => {
            const isSel = sameDay(d, selected);
            const isToday = sameDay(d, today);
            const count = (tasks || []).filter((t) => (t.due_date || "").slice(0, 10) === d.toISOString().slice(0, 10)).length;
            return (
              <button key={i} onClick={() => setSelected(d)} className={`rounded-lg border p-2 text-center transition-colors ${isSel ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:bg-muted/40"}`}>
                <p className={`text-[10px] uppercase ${isSel ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{DOW[i]}</p>
                <p className={`text-sm font-semibold ${isSel ? "text-primary-foreground" : "text-foreground"}`}>{d.getDate()}</p>
                <p className={`text-[10px] ${isSel ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{count > 0 ? `${count}` : "—"}</p>
              </button>
            );
          })}
        </div>

        <div className="border-t border-border pt-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-muted-foreground capitalize">{fmtLong(selected)}</p>
            <span className="text-xs text-muted-foreground">{itens.length} atividades</span>
          </div>
          {itens.length === 0 ? (
            <div className="flex flex-col items-center text-center py-8">
              <div className="h-12 w-12 rounded-full border-2 border-muted flex items-center justify-center mb-3"><CalIcon className="h-6 w-6 text-muted-foreground" /></div>
              <p className="font-medium text-foreground">Um dia com espaço para novos negócios.</p>
              <p className="text-xs text-muted-foreground mt-1">Agende uma visita, ligação ou apresentação para esta data.</p>
              <button onClick={onAgendar} className="mt-4 inline-flex items-center rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted/40">+ Novo agendamento</button>
            </div>
          ) : (
            <ul className="space-y-2">
              {itens.map((t) => (
                <li key={t.id} className={`rounded-lg border p-3 transition-colors group cursor-pointer ${t.completed ? "border-primary/40 border-t-4 border-t-primary bg-primary/10" : "border-border/60 hover:border-primary/40 hover:bg-primary/10"}`}>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-16 shrink-0">{t.due_date?.slice(11, 16) || "horário livre"}</span>
                    <button onClick={() => onEditTask?.(t)} className="flex-1 min-w-0 text-left">
                      <span className="block text-sm font-medium truncate group-hover:text-primary">{t.title || "Compromisso"}</span>
                      <span className="block text-xs text-muted-foreground truncate">{t.client_name || ""}{t.assignee_name ? ` · ${t.assignee_name}` : ""}</span>
                      {t.notes && <span className="block text-[11px] text-muted-foreground/80 truncate mt-0.5">📝 {t.notes}</span>}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {t.completed ? (
                        <span className="text-xs text-emerald-600 inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> concluído</span>
                      ) : (
                        <>
                          <button onClick={() => setRemarcar({ type: "task", id: t.id, client_name: t.client_name, current_date: t.due_date })} className="inline-flex items-center justify-center rounded-md border border-border p-1.5 text-foreground hover:bg-muted/40" title="Remarcar">
                            <CalendarClock className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => setAnotar(t)} className="inline-flex items-center justify-center rounded-md border border-border p-1.5 text-foreground hover:bg-muted/40" title="Anotar">
                            <StickyNote className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => onEditTask?.(t)} className="inline-flex items-center justify-center rounded-md border border-border p-1.5 text-foreground hover:bg-muted/40" title="Editar">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={async () => { try { await base44.entities.Task.update(t.id, { completed: true, completed_at: new Date().toISOString() }); toast({ title: "Compromisso concluído" }); onReload?.(); } catch (e) { toast({ title: "Erro", description: e?.message || "", variant: "destructive" }); } }} className="inline-flex items-center justify-center rounded-md border border-border p-1.5 text-foreground hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200" title="Concluir">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <CrmRemarcarDialog open={!!remarcar} onOpenChange={(o) => !o && setRemarcar(null)} target={remarcar} onSaved={() => onReload?.()} />
      <CrmTaskAnotarDialog open={!!anotar} onOpenChange={(o) => !o && setAnotar(null)} task={anotar} onSaved={() => onReload?.()} />
    </div>
  );
}