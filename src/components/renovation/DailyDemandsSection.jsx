import { Zap, ChevronRight, CalendarCheck } from "lucide-react";
import { buttonResetClass } from "@/components/renovation/renovationShared";

const PRIORITY_CHIP = {
  urgente: "bg-destructive/10 text-destructive border-destructive/30",
  alta: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  media: "bg-primary/10 text-primary border-primary/30",
  baixa: "bg-muted text-muted-foreground border-border",
};

const PRIORITY_TXT = { urgente: "Urgente", alta: "Alta", media: "Média", baixa: "Baixa" };

const ETAPA_CHIP = {
  reserva_mercado: "bg-chart-2/10 text-chart-2 border-chart-2/30",
  cotacao_andamento: "bg-primary/10 text-primary border-primary/30",
  pendencias_subscricao: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  propostas_recebidas: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  comparativo_tecnico: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  apresentacao: "bg-chart-4/10 text-chart-4 border-chart-4/30",
  negociacao: "bg-chart-4/10 text-chart-4 border-chart-4/30",
  renovado: "bg-chart-2/15 text-chart-2 border-chart-2/40",
  nao_renovado: "bg-destructive/10 text-destructive border-destructive/30",
  cancelado: "bg-muted text-muted-foreground border-border",
};
export const etapaChip = (k) => ETAPA_CHIP[k] || "bg-muted text-muted-foreground border-border";

const initials = (name) => {
  if (!name) return "—";
  const p = name.trim().split(/\s+/);
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
};

const timeOf = (iso) => {
  if (!iso) return null;
  const m = /\d{4}-\d{2}-\d{2}.?(\d{2}):(\d{2})/.exec(iso);
  return m ? `${m[1]}:${m[2]}` : null;
};

// Seção de Demandas Diárias — listagem horizontal de cards das tarefas do dia.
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
            <button onClick={onCreate} className={buttonResetClass() + " text-xs px-2.5 py-1.5 rounded-md border border-border hover:border-primary/40 hover:text-primary transition-colors"}>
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
            const time = timeOf(r.next_action_date);
            return (
              <button
                key={r.id}
                onClick={() => onOpen(r.id)}
                className="min-w-[240px] w-[248px] shrink-0 text-left bg-card border border-border rounded-xl p-3.5 hover:border-primary/40 hover:shadow-soft-lg transition-all"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${PRIORITY_CHIP[r.priority] || PRIORITY_CHIP.media}`}>
                    {PRIORITY_TXT[r.priority] || "Média"}
                  </span>
                  {time && <span className="text-[11px] font-mono text-muted-foreground">{time}</span>}
                </div>
                <p className="text-sm font-semibold leading-snug line-clamp-2 mb-1">
                  {r.next_action || "Ação não definida"}
                </p>
                <p className="text-[11px] text-muted-foreground mb-2.5 truncate">
                  {r.client_name || "—"} · {r.process_number}
                </p>
                <span className={`inline-flex text-[10px] font-medium px-2 py-0.5 rounded-md border ${etapaChip(r.etapa)}`}>
                  {etapaLabel(r.etapa)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const etapaLabel = (k) => {
  const map = {
    planejamento: "Planejamento",
    levantamento_inicial: "Levantamento inicial",
    atualizacao_qar: "Atualização de QAR",
    coleta_documental: "Coleta documental",
    reserva_mercado: "Reserva de mercado",
    cotacao_andamento: "Cotação em andamento",
    pendencias_subscricao: "Pendências de subscrição",
    propostas_recebidas: "Propostas recebidas",
    comparativo_tecnico: "Comparativo técnico",
    apresentacao: "Apresentação",
    negociacao: "Negociação",
    renovado: "Renovado",
    nao_renovado: "Não renovado",
    cancelado: "Cancelado",
  };
  return map[k] || k || "—";
};

function isActive(r) {
  return r.status_geral === "ativo" &&
    r.prazo_resolucao &&
    r.prazo_resolucao.length === 10 &&
    r.prazo_resolucao === new Date().toISOString().slice(0, 10);
}

export { initials };