import { Clock3, Plus } from "lucide-react";
import { fmtDate } from "@/lib/renovationConstants";
import CalendarReminderButton from "@/components/renovation/CalendarReminderButton";

const FAIXAS_BACKLOG = [
  { key: "0-5", label: "0-5 dias", min: 0, max: 5 },
  { key: "6-10", label: "6-10 dias", min: 6, max: 10 },
  { key: "11-15", label: "11-15 dias", min: 11, max: 15 },
];

// Coluna esquerda do painel principal — "Demandas Menores: próximos 15 dias".
// Visual estilo Trello: 3 colunas verticais (uma por faixa) com cards simples —
// Título (cliente), data (vencimento) e abaixo o que precisa ser feito + lembrete no Google Agenda.
export default function DemandasMenoresSection({ renovations, onOpen, onCreate }) {
  const active = renovations.filter((r) => r.status_geral === "ativo");
  const byFaixa = FAIXAS_BACKLOG.map((f) => ({
    ...f,
    items: active
      .filter((r) => (r.days ?? -1) >= f.min && (r.days ?? -1) <= f.max)
      .sort((a, b) => (a.days ?? 0) - (b.days ?? 0)),
  }));

  return (
    <div className="bg-card border border-border rounded-xl p-4 shadow-soft h-full flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-chart-3/10 flex items-center justify-center shrink-0">
            <Clock3 className="h-5 w-5 text-chart-3" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Demandas Menores</h3>
            <p className="text-xs text-muted-foreground">Próximos 15 dias</p>
          </div>
        </div>
        {onCreate && (
          <button onClick={onCreate} className="text-xs px-2.5 py-1.5 rounded-md border border-border hover:border-primary/40 hover:text-primary transition-colors inline-flex items-center gap-1">
            <Plus className="h-3.5 w-3.5" /> Novo processo
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3 flex-1 min-h-0">
        {byFaixa.map((f) => (
          <div key={f.key} className="flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{f.label}</span>
              <span className="text-[11px] font-semibold text-foreground/70">{f.items.length}</span>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto kanban-scrollbar pr-0.5">
              {f.items.length === 0 ? (
                <div className="h-full grid place-items-center text-[11px] text-muted-foreground border border-dashed border-border rounded-lg min-h-[80px]">
                  Sem demandas
                </div>
              ) : (
                f.items.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => onOpen(r.id)}
                    className="bg-card border border-border rounded-lg p-2.5 hover:border-primary/40 hover:shadow-soft-lg transition-all cursor-pointer flex flex-col gap-1"
                  >
                    <p className="text-xs font-semibold leading-snug line-clamp-2">{r.client_name || "—"}</p>
                    <p className="text-[10px] text-muted-foreground">{fmtDate(r.due_date)}{r.days != null ? ` · ${r.days}d` : ""}</p>
                    <p className="text-[11px] text-foreground/80 leading-snug line-clamp-3 min-h-[2.4em]">
                      {r.next_action || "Sem próxima ação definida"}
                    </p>
                    <div className="mt-0.5 flex justify-end" onClick={(e) => e.stopPropagation()}>
                      <CalendarReminderButton
                        defaultTitle={r.client_name || "Lembrete Wallerius"}
                        defaultDate={r.due_date}
                        defaultDescription={r.next_action || ""}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}