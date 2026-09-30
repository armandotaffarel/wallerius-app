import { Plus, Store, ChevronRight } from "lucide-react";
import { fmtDate } from "@/lib/renovationConstants";
import {
  ETAPA_SHORT, etapaTone, PRIORITY_TONE, PRIORITY_TXT, avatarInitials
} from "@/components/renovation/renovationShared";
import CalendarReminderButton from "@/components/renovation/CalendarReminderButton";

// Coluna direita do painel principal — "Reservas Maiores: controle 30 / 60 / 90 / 120 dias".
// Cada bloco é independente: um card com KPI à esquerda e mini-tabela à direita.
// Ordem da maior para a menor: 120 → 90 → 60 → 30 dias (começa a informar a partir de 120).
const BLOCOS = [
  { key: "120", label: "120 dias", min: 91, max: 120 },
  { key: "90", label: "90 dias", min: 61, max: 90 },
  { key: "60", label: "60 dias", min: 31, max: 60 },
  { key: "30", label: "30 dias", min: 0, max: 30 },
];

export default function ReservasMaioresSection({ renovations, onOpen, onCreate }) {
  const active = renovations.filter((r) => r.status_geral === "ativo");

  const grupos = BLOCOS.map((b) => {
    const items = active
      .filter((r) => (r.days ?? -1) >= b.min && (r.days ?? -1) <= b.max)
      .sort((a, c) => (a.days ?? 0) - (c.days ?? 0))
      .slice(0, 5);
    const total = active.filter((r) => (r.days ?? -1) >= b.min && (r.days ?? -1) <= b.max).length;
    // Contagem por etapa — para o pequeno breakdown do KPI.
    const porEtapa = {
      planejamento: 0, reserva: 0, cotacao: 0, propostas: 0, outros: 0,
    };
    for (const r of active.filter((r) => (r.days ?? -1) >= b.min && (r.days ?? -1) <= b.max)) {
      if (["planejamento", "levantamento_inicial", "atualizacao_qar", "coleta_documental"].includes(r.etapa)) porEtapa.planejamento++;
      else if (r.etapa === "reserva_mercado") porEtapa.reserva++;
      else if (["cotacao_andamento", "pendencias_subscricao"].includes(r.etapa)) porEtapa.cotacao++;
      else if (["propostas_recebidas", "comparativo_tecnico", "apresentacao", "negociacao"].includes(r.etapa)) porEtapa.propostas++;
      else porEtapa.outros++;
    }
    return { ...b, items, total, porEtapa };
  });

  return (
    <div className="bg-card border border-border rounded-xl p-4 shadow-soft h-full flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-chart-2/10 flex items-center justify-center shrink-0">
            <Store className="h-5 w-5 text-chart-2" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Reservas Maiores</h3>
            <p className="text-xs text-muted-foreground">Controle 30 / 60 / 90 / 120 dias</p>
          </div>
        </div>
        {onCreate && (
          <button
            onClick={onCreate}
            className="text-xs px-2.5 py-1.5 rounded-md border border-border hover:border-chart-2/40 hover:text-chart-2 transition-colors inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" /> Novo processo
          </button>
        )}
      </div>

      <div className="space-y-3 flex-1">
        {grupos.map((g) => (
          <div key={g.key} className="rounded-lg border border-border overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr]">
              {/* Lado KPI */}
              <div className="bg-chart-2/5 p-3 flex flex-col justify-center">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-heading font-bold text-chart-2 leading-none">{g.key}</span>
                  <span className="text-[11px] text-muted-foreground">dias</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">faltam para o vencimento</p>
                <div className="text-[11px] text-foreground mt-2 font-medium">{g.total} processos</div>
                <div className="mt-1 text-[10px] text-muted-foreground leading-relaxed">
                  {g.porEtapa.planejamento} planejamento · {g.porEtapa.reserva} reserva<br />
                  {g.porEtapa.cotacao} cotação · {g.porEtapa.propostas} propostas
                </div>
              </div>
              {/* Lado mini-tabela */}
              <div className="p-2">
                {g.items.length === 0 ? (
                  <div className="h-full min-h-[70px] grid place-items-center text-[11px] text-muted-foreground">
                    Sem processos nesta faixa.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="text-left text-muted-foreground border-b border-border">
                          <th className="px-1.5 py-1 font-semibold uppercase tracking-wide">Cliente</th>
                          <th className="px-1.5 py-1 font-semibold uppercase tracking-wide">Venc.</th>
                          <th className="px-1.5 py-1 font-semibold uppercase tracking-wide">Dias</th>
                          <th className="px-1.5 py-1 font-semibold uppercase tracking-wide">Status</th>
                          <th className="px-1.5 py-1 font-semibold uppercase tracking-wide">Urg.</th>
                          <th className="px-1.5 py-1 font-semibold uppercase tracking-wide text-center">Lembrete</th>
                        </tr>
                      </thead>
                      <tbody>
                        {g.items.map((r) => (
                          <tr
                            key={r.id}
                            onClick={() => onOpen(r.id)}
                            className="border-b border-border/40 last:border-0 hover:bg-accent/40 cursor-pointer transition-colors"
                          >
                            <td className="px-1.5 py-1.5 max-w-[120px] truncate font-medium">{r.client_name || "—"}</td>
                            <td className="px-1.5 py-1.5 whitespace-nowrap">{fmtDate(r.due_date)}</td>
                            <td className={`px-1.5 py-1.5 text-center font-semibold ${r.days == null ? "text-muted-foreground" : r.days < 0 ? "text-destructive" : r.days <= 30 ? "text-chart-3" : "text-foreground"}`}>
                              {r.days == null ? "—" : r.days}
                            </td>
                            <td className="px-1.5 py-1.5">
                              <span className={`inline-flex text-[9px] font-medium px-1.5 py-0.5 rounded border ${etapaTone(r.etapa)}`}>
                                {ETAPA_SHORT[r.etapa] || r.etapa}
                              </span>
                            </td>
                            <td className={`px-1.5 py-1.5 ${PRIORITY_TONE[r.priority] || ""} font-semibold`}>
                              {PRIORITY_TXT[r.priority] || "Média"}
                            </td>
                            <td className="px-1.5 py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                              <CalendarReminderButton
                                defaultTitle={r.client_name || "Lembrete Wallerius"}
                                defaultDate={r.due_date}
                                defaultDescription={r.next_action || ""}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}