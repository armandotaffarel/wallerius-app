import { useMemo, useState } from "react";
import { Plus, Clock3 } from "lucide-react";
import { fmtDate } from "@/lib/renovationConstants";
import {
  ETAPA_SHORT, etapaTone, PRIORITY_TONE, PRIORITY_TXT, avatarInitials
} from "@/components/renovation/renovationShared";

const FAIXAS_BACKLOG = [
  { key: "0-5", label: "0-5 dias", min: 0, max: 5 },
  { key: "6-10", label: "6-10 dias", min: 6, max: 10 },
  { key: "11-15", label: "11-15 dias", min: 11, max: 15 },
];

// Coluna esquerda do painel principal — "Demandas Menores: próximos 15 dias".
// Cards independentes separados por faixas de vencimento: 0-5 / 6-10 / 11-15 dias.
export default function DemandasMenoresSection({ renovations, onOpen, onCreate }) {
  const [tab, setTab] = useState("0-5");

  const active = renovations.filter((r) => r.status_geral === "ativo");
  const byFaixa = useMemo(() => {
    const out = {};
    for (const f of FAIXAS_BACKLOG) {
      out[f.key] = active.filter((r) => (r.days ?? -1) >= f.min && (r.days ?? -1) <= f.max)
        .sort((a, b) => (a.days ?? 0) - (b.days ?? 0));
    }
    return out;
  }, [active]);

  const rows = byFaixa[tab] || [];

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
          <button
            onClick={onCreate}
            className="text-xs px-2.5 py-1.5 rounded-md border border-border hover:border-primary/40 hover:text-primary transition-colors inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" /> Novo processo
          </button>
        )}
      </div>

      {/* Tabs por faixa */}
      <div className="flex gap-1 mb-3 border-b border-border">
        {FAIXAS_BACKLOG.map((f) => {
          const activeTab = tab === f.key;
          return (
            <button
              key={f.key}
              onClick={() => setTab(f.key)}
              className={`px-3 py-1.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
                activeTab ? "border-chart-3 text-chart-3" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label} <span className="ml-1 font-semibold">({byFaixa[f.key].length})</span>
            </button>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 grid place-items-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
          Sem demandas nesta faixa.
        </div>
      ) : (
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border bg-muted/30">
                <th className="px-2 py-2 font-semibold uppercase tracking-wide">Cliente</th>
                <th className="px-2 py-2 font-semibold uppercase tracking-wide">Vencimento</th>
                <th className="px-2 py-2 font-semibold uppercase tracking-wide">Etapa</th>
                <th className="px-2 py-2 font-semibold uppercase tracking-wide">Próxima ação</th>
                <th className="px-2 py-2 font-semibold uppercase tracking-wide">Resp.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => onOpen(r.id)}
                  className="border-b border-border/50 last:border-0 hover:bg-accent/40 cursor-pointer transition-colors"
                >
                  <td className="px-2 py-2.5">
                    <div className="font-medium truncate max-w-[150px]">{r.client_name || "—"}</div>
                    <div className="text-[10px] font-mono text-muted-foreground">{r.process_number}</div>
                  </td>
                  <td className="px-2 py-2.5 whitespace-nowrap">
                    <div>{fmtDate(r.due_date)}</div>
                    <div className={`text-[10px] font-semibold ${r.days <= 5 ? "text-destructive" : "text-muted-foreground"}`}>{r.days}d</div>
                  </td>
                  <td className="px-2 py-2.5">
                    <span className={`inline-flex text-[10px] font-medium px-2 py-0.5 rounded-md border ${etapaTone(r.etapa)}`}>
                      {ETAPA_SHORT[r.etapa] || r.etapa}
                    </span>
                  </td>
                  <td className="px-2 py-2.5 max-w-[150px]">
                    {r.next_action ? (
                      <div className="truncate">
                        <span className={PRIORITY_TONE[r.priority] || ""}>{r.next_action}</span>
                        {r.next_action_date && <div className="text-[10px] text-muted-foreground">{fmtDate(r.next_action_date)}</div>}
                      </div>
                    ) : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-6 w-6 rounded-full bg-muted text-[10px] font-semibold flex items-center justify-center text-muted-foreground">
                        {avatarInitials(r.responsible_name || r.responsible_email)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}