import { useMemo, useState } from "react";
import { KanbanSquare, ChevronDown } from "lucide-react";
import { normalizeStage, stageLabel } from "@/lib/crmStageMap";

// Funil comercial — Kanban por etapa. Colunas mapeadas para os estágios
// canônicos do CRM. Clique no cartão abre a ficha. Não reescreve estágio
// automaticamente (drag-and-drop exige mudança explícita via ficha).
const COLUMNS = [
  { id: "lead_identificado", label: "A prospectar", color: "#637DAF" },
  { id: "contato_efetivo", label: "Contato iniciado", color: "#3b82f6" },
  { id: "diagnostico_risco", label: "Qualificação", color: "#6366f1" },
  { id: "aguardando_dados", label: "Dados em coleta", color: "#8b5cf6" },
  { id: "em_cotacao", label: "Cotação no RS", color: "#7c3aed" },
  { id: "proposta_apresentada", label: "Proposta apresentada", color: "#16a34a" },
  { id: "negociacao", label: "Decisão", color: "#a855f7" },
  { id: "emissao", label: "Ganho", color: "#22c55e" },
  { id: "perdido", label: "Perdido", color: "#ef4444" },
];

export default function FunilComercialTab({ opps, onOpen }) {
  const [open, setOpen] = useState(true);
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

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center justify-between p-4 hover:bg-muted/30">
        <span className="flex items-center gap-2 font-heading font-semibold text-sm">
          <KanbanSquare className="h-4 w-4 text-muted-foreground" /> Abrir quadro de oportunidades por etapa
        </span>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>
      {open && (
        <div className="px-4 pb-4">
          <div className="flex items-center justify-between mb-3 text-xs text-muted-foreground">
            <span>Abra um cartão para atualizar a etapa e combinar o próximo passo.</span>
            <span>{total} contas</span>
          </div>
          <div className="overflow-x-auto kanban-scrollbar pb-2">
            <div className="flex gap-3 min-w-max">
              {COLUMNS.map((c) => (
                <div key={c.id} className="w-60 shrink-0">
                  <div className="rounded-t-md border-b-2" style={{ borderColor: c.color }}>
                    <div className="flex items-center justify-between px-3 py-2 bg-muted/40 rounded-t-md">
                      <span className="text-xs font-medium text-foreground">{c.label}</span>
                      <span className="text-xs rounded-full bg-card border border-border px-2 py-0.5">{groups[c.id].length}</span>
                    </div>
                  </div>
                  <div className="space-y-2 mt-2">
                    {groups[c.id].length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">Sem oportunidades</div>
                    ) : groups[c.id].slice(0, 20).map((o) => (
                      <button key={o.id} onClick={() => onOpen(o)} className="w-full text-left rounded-lg border border-border bg-card p-2.5 hover:shadow-soft transition-shadow">
                        <p className="text-sm font-medium truncate">{o.client_name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{o.city || "—"}{o.ramo ? ` · ${o.ramo}` : ""}</p>
                        {o.next_followup && <p className="text-[10px] text-muted-foreground mt-1">Retorno {(o.next_followup || "").slice(0, 10).split("-").reverse().join("/")}</p>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}