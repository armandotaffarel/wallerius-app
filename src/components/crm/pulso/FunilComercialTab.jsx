import { useMemo, useState } from "react";
import { KanbanSquare, ChevronDown, MapPin, Clock, LayoutGrid } from "lucide-react";
import { normalizeStage, stageLabel } from "@/lib/crmStageMap";
import { productLabels } from "@/lib/crmWorkspace";

// 01 — Funil comercial. Card-resumo com as 9 etapas em grade + quadro Kanban
// por etapa. Clique no cartão abre a ficha. Não reescreve estágio
// automaticamente (drag-and-drop exige mudança explícita via ficha).
const COLUMNS = [
  { id: "lead_identificado", label: "A prospectar", color: "#3b82f6" },
  { id: "contato_efetivo", label: "Contato iniciado", color: "#3b82f6" },
  { id: "diagnostico_risco", label: "Qualificação", color: "#3b82f6" },
  { id: "aguardando_dados", label: "Dados em coleta", color: "#8b5cf6" },
  { id: "em_cotacao", label: "Cotação no operacional", color: "#3b82f6" },
  { id: "proposta_apresentada", label: "Proposta apresentada", color: "#3b82f6" },
  { id: "negociacao", label: "Decisão", color: "#f59e0b" },
  { id: "emissao", label: "Ganho", color: "#10b981" },
  { id: "perdido", label: "Perdido", color: "#ef4444" },
];

const fmtLong = (v) => {
  const d = (v || "").slice(0, 10);
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
};

function priorityOf(o, hoje) {
  const d = (o.next_followup || "").slice(0, 10);
  if (d && d < hoje) return { label: "Alta", color: "#eab308" };
  if (d === hoje) return { label: "Média", color: "#3b82f6" };
  if (d) return { label: "Média", color: "#3b82f6" };
  return { label: "Baixa", color: "#a0aec0" };
}

export default function FunilComercialTab({ opps, onOpen, onBackToOverview }) {
  const [open, setOpen] = useState(true);
  const hoje = (new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()));

  const groups = useMemo(() => {
    const map = {};
    for (const c of COLUMNS) map[c.id] = [];
    (opps || []).forEach((o) => {
      const id = normalizeStage(o.stage);
      if (map[id]) map[id].push(o);
    });
    return map;
  }, [opps]);

  const total = (opps || []).length;
  // Etapa ativa = aquela com mais oportunidades (destaque no resumo).
  const activeStage = useMemo(() => {
    let best = COLUMNS[0], max = -1;
    for (const c of COLUMNS) {
      if (groups[c.id].length > max) { max = groups[c.id].length; best = c; }
    }
    return best;
  }, [groups]);

  return (
    <div className="space-y-4">
      {/* Cabeçalho da seção */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-muted text-foreground text-xs font-semibold px-2 py-0.5 mb-1">01</span>
          <h2 className="font-heading text-xl font-bold text-foreground">Funil comercial</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Da primeira abordagem à decisão: veja onde cada oportunidade está.</p>
        </div>
        {onBackToOverview && (
          <button onClick={onBackToOverview} className="text-sm text-foreground hover:underline shrink-0">Visão geral ↗</button>
        )}
      </div>

      {/* Card-resumo: funil ponta a ponta */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <LayoutGrid className="h-5 w-5 text-primary" />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Do primeiro contato ao fechamento</p>
              <h3 className="font-heading font-semibold text-foreground">Seu funil, de ponta a ponta.</h3>
            </div>
          </div>
          <span className="text-xs text-muted-foreground shrink-0">{total} contas</span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2">
          {COLUMNS.map((c) => {
            const isActive = c.id === activeStage.id && groups[c.id].length > 0;
            return (
              <div key={c.id} className="text-center">
                <p className="text-2xl font-heading font-bold text-foreground">{groups[c.id].length}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{c.label}</p>
                <div className={`mt-2 h-0.5 rounded-full mx-auto w-8 ${isActive ? "" : "opacity-30"}`} style={{ backgroundColor: c.color }} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Quadro Kanban por etapa */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center justify-between px-4 py-3 bg-muted/30 hover:bg-muted/50">
          <span className="flex items-center gap-2 font-heading font-semibold text-sm text-foreground">
            <KanbanSquare className="h-4 w-4 text-muted-foreground" /> Abrir quadro de oportunidades por etapa
          </span>
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`} />
        </button>
        {open && (
          <div className="px-4 pb-4 pt-3">
            <div className="flex items-center justify-between mb-3 text-xs text-muted-foreground">
              <span>Abra um cartão para atualizar a etapa e combinar o próximo passo.</span>
              <span>{total} contas</span>
            </div>
            <div className="overflow-x-auto kanban-scrollbar pb-2">
              <div className="flex gap-3 min-w-max">
                {COLUMNS.map((c) => (
                  <div key={c.id} className="w-60 shrink-0">
                    <div className="flex items-center justify-between px-1 mb-2">
                      <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                        {c.label}
                      </span>
                      <span className="text-xs text-muted-foreground">{groups[c.id].length}</span>
                    </div>
                    <div className="space-y-2">
                      {groups[c.id].length === 0 ? (
                        <div className="rounded-lg border border-dashed border-border p-5 text-center text-xs text-muted-foreground">Sem oportunidades</div>
                      ) : groups[c.id].slice(0, 20).map((o) => {
                        const prio = priorityOf(o, hoje);
                        const locale = [o.city, o.state].filter(Boolean).join(" / ");
                        const ramo = o.ramo || productLabels[o.product] || "";
                        return (
                          <button key={o.id} onClick={() => onOpen(o)} className="w-full text-left rounded-lg border border-border bg-card p-3 hover:shadow-soft transition-shadow">
                            <div className="flex items-center justify-between mb-1.5">
                              <p className="text-sm font-semibold text-foreground truncate">{o.client_name}</p>
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground shrink-0">
                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: prio.color }} />
                                {prio.label}
                              </span>
                            </div>
                            {locale && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3 shrink-0" /> {locale}
                              </p>
                            )}
                            {ramo && (
                              <span className="inline-block mt-1.5 rounded-md bg-muted px-2 py-0.5 text-[11px] text-foreground">{ramo}</span>
                            )}
                            <div className="mt-2 pt-2 border-t border-border/60 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span className="truncate">{o.next_action || "Agendar primeira visita"}</span>
                              {fmtLong(o.next_followup) && <span className="shrink-0">· {fmtLong(o.next_followup)}</span>}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}