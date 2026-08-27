import { Zap, ChevronRight, CalendarCheck } from "lucide-react";
import { fmtDate } from "@/lib/renovationConstants";
import CalendarReminderButton from "@/components/renovation/CalendarReminderButton";

const timeOf = (iso) => {
  if (!iso) return null;
  const m = /\d{4}-\d{2}-\d{2}.?(\d{2}):(\d{2})/.exec(iso);
  return m ? `${m[1]}:${m[2]}` : null;
};

// Seção de Demandas Diárias — listagem horizontal de cards estilo Trello:
// Título (cliente), data e abaixo o que precisa ser feito + lembrete no Google Agenda.
export default function DailyDemandsSection({ renovations, onOpen, onCreate, onAll }) {
  const items = renovations.filter(isActive);

  return (
    <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Zap className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Demandas Diárias</h3>
            <p className="text-xs text-muted-foreground">Seu plano de ação para hoje</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onCreate && (
            <button onClick={onCreate} className="text-xs px-2.5 py-1.5 rounded-md border border-border hover:border-primary/40 hover:text-primary transition-colors inline-flex items-center gap-1">
              + Novo processo
            </button>
          )}
          {onAll && (
            <button onClick={onAll} className="text-xs text-primary hover:underline flex items-center gap-1">
              Ver todas as tarefas <ChevronRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-10 text-xs text-muted-foreground border border-dashed border-border rounded-lg">
          <CalendarCheck className="h-6 w-6 mx-auto mb-2 text-muted-foreground/50" />
          Sem demandas para hoje. Tudo em dia.
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 kanban-scrollbar -mx-1 px-1">
          {items.map((r) => {
            const dateRaw = r.next_action_date || r.due_date;
            const time = timeOf(r.next_action_date);
            return (
              <div
                key={r.id}
                onClick={() => onOpen(r.id)}
                className="min-w-[220px] w-[224px] shrink-0 text-left bg-card border border-border rounded-xl p-3.5 hover:border-primary/40 hover:shadow-soft-lg transition-all cursor-pointer flex flex-col gap-1.5"
              >
                {/* Título */}
                <p className="text-sm font-semibold leading-snug line-clamp-2">{r.client_name || "—"}</p>
                {/* Data */}
                <p className="text-[11px] text-muted-foreground">{fmtDate(dateRaw)}{time ? ` · ${time}` : ""}</p>
                {/* O que precisa ser feito */}
                <p className="text-xs text-foreground/80 leading-snug line-clamp-3 min-h-[2.4em]">
                  {r.next_action || "Sem próxima ação definida"}
                </p>
                <div className="mt-1 flex justify-end" onClick={(e) => e.stopPropagation()}>
                  <CalendarReminderButton
                    defaultTitle={r.client_name || "Lembrete Wallerius"}
                    defaultDate={dateRaw}
                    defaultTime={time || ""}
                    defaultDescription={r.next_action || ""}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function isActive(r) {
  return r.status_geral === "ativo" &&
    r.prazo_resolucao &&
    r.prazo_resolucao.length === 10 &&
    r.prazo_resolucao === new Date().toISOString().slice(0, 10);
}