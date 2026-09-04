import { useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, AlertCircle, Clock, ListChecks } from "lucide-react";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import Avatar from "@/components/central/Avatar";
import { computeWeekAgenda, computeRoutineKpis, computeRoutineByVendedor, computeOppsWithoutNextAction } from "@/lib/salesCentralData";

const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default function RotinaTab({ base, vendedores }) {
  const [weekStart, setWeekStart] = useState(() => {
    const now = new Date();
    const day = (now.getDay() + 6) % 7;
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
    return d;
  });

  const routine = useMemo(() => computeRoutineKpis(base, weekStart), [base, weekStart]);
  const byVend = useMemo(() => computeRoutineByVendedor(base, weekStart), [base, weekStart]);
  const noNext = useMemo(() => computeOppsWithoutNextAction(base), [base]);

  const shiftWeek = (days) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + days);
    setWeekStart(d);
  };

  const fmtWeek = `${weekStart.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })} – ${new Date(weekStart.getTime() + 4 * 86400000).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}`;

  const vendName = (email) => {
    const v = vendedores.find((x) => x.email === email);
    return v?.nickname || v?.full_name || email;
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SalesCentralKpi icon={ListChecks} label="Planejado na Semana" value={String(routine.planned)} tone="default" sub={fmtWeek} />
        <SalesCentralKpi icon={CheckCircle2} label="Realizado" value={String(routine.done)} tone="green" sub={`${routine.execution}% execução`} />
        <SalesCentralKpi icon={AlertCircle} label="Vencido" value={String(routine.overdue)} tone="red" />
        <SalesCentralKpi icon={Clock} label="Sem Próxima Ação" value={String(noNext.length)} tone="orange" sub="oportunidades paradas" />
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={() => shiftWeek(-7)} className="h-8 w-8 rounded-md border border-border bg-card hover:bg-muted flex items-center justify-center text-sm">←</button>
          <span className="text-sm font-medium px-2">{fmtWeek}</span>
          <button onClick={() => shiftWeek(7)} className="h-8 w-8 rounded-md border border-border bg-card hover:bg-muted flex items-center justify-center text-sm">→</button>
        </div>
        <button onClick={() => { const now = new Date(); const day = (now.getDay() + 6) % 7; setWeekStart(new Date(now.getFullYear(), now.getMonth(), now.getDate() - day)); }} className="text-xs text-primary hover:underline">Hoje</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Agenda da Equipe */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-soft overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="text-sm font-heading font-semibold flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> Agenda da Equipe</h3>
          </div>
          <div className="grid grid-cols-5 divide-x divide-border">
            {routine.agenda.map((day, i) => (
              <div key={i} className="min-h-[200px] flex flex-col">
                <div className="px-2 py-2 text-center border-b border-border/50 bg-muted/30">
                  <p className="text-[11px] font-medium text-muted-foreground uppercase">{DOW[day.date.getDay()]}</p>
                  <p className="text-sm font-heading font-semibold">{day.date.getDate()}</p>
                </div>
                <div className="flex-1 p-1.5 space-y-1.5 overflow-y-auto kanban-scrollbar max-h-[260px]">
                  {day.tasks.map((t) => (
                    <div key={t.id} className={`rounded-md p-1.5 text-[11px] border ${t.completed ? "bg-secondary/10 border-secondary/20" : new Date(t.due_date) < new Date() ? "bg-destructive/10 border-destructive/20" : "bg-muted/40 border-border/50"}`}>
                      <p className="font-medium truncate leading-tight">{t.title}</p>
                      <p className="text-muted-foreground truncate mt-0.5">{t.assignee_name || t.client_name || ""}</p>
                    </div>
                  ))}
                  {day.tasks.length === 0 && <p className="text-[10px] text-muted-foreground/60 text-center py-4">—</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Execução por Vendedor */}
        <div className="bg-card border border-border rounded-xl shadow-soft p-4">
          <h3 className="text-sm font-heading font-semibold mb-3">Execução por Vendedor</h3>
          <div className="space-y-2.5">
            {Object.entries(byVend).sort((a, b) => b[1].planned - a[1].planned).map(([email, r]) => {
              const pct = r.planned > 0 ? Math.round((r.done / r.planned) * 100) : 0;
              return (
                <div key={email} className="flex items-center gap-2.5">
                  <Avatar name={vendName(email)} email={email} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between mb-0.5">
                      <p className="text-xs font-medium truncate">{vendName(email)}</p>
                      <span className="text-[11px] text-muted-foreground">{r.done}/{r.planned}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${pct >= 80 ? "bg-secondary" : pct >= 50 ? "bg-chart-3" : "bg-destructive"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
            {Object.keys(byVend).length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Sem atividades na semana.</p>}
          </div>
        </div>
      </div>

      {/* Sem próxima ação */}
      <div className="bg-card border border-border rounded-xl shadow-soft p-4">
        <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><AlertCircle className="h-4 w-4 text-chart-3" /> Oportunidades Sem Próxima Ação</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
          {noNext.map((o) => (
            <div key={o.id} className="bg-muted/30 rounded-lg p-3 border border-border/50">
              <p className="text-sm font-medium truncate">{o.client_name}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{o.salesperson_name || "Sem responsável"}</p>
              <span className="inline-block text-[10px] bg-muted px-1.5 py-0.5 rounded mt-1.5 capitalize">{o.stage}</span>
            </div>
          ))}
          {noNext.length === 0 && <p className="text-sm text-muted-foreground text-center py-4 col-span-full">Todas as oportunidades têm próxima ação definida. ✅</p>}
        </div>
      </div>
    </div>
  );
}