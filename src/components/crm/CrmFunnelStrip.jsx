import { CRM_STAGES_NEW, normalizeStage } from "@/lib/crmStageMap";

// Funil visual horizontal: distribuição das oportunidades ativas por etapa.
// Clique rola até a lista central. Não substitui nem reescreve as etapas reais.
export default function CrmFunnelStrip({ rows, loading, onStageClick }) {
  const map = {};
  for (const r of rows || []) {
    const id = normalizeStage(r.stage);
    map[id] = (map[id] || 0) + (r.count || 0);
  }
  const total = Object.values(map).reduce((a, b) => a + b, 0);
  const stages = CRM_STAGES_NEW.filter((s) => s.id !== "perdido");
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-heading font-semibold text-sm">Funil — distribuição das oportunidades</h2>
        <span className="text-xs text-muted-foreground">{loading ? "…" : `${total} ativas`}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2">
        {stages.map((s) => {
          const count = map[s.id] || 0;
          const pct = total ? Math.round((count / total) * 100) : 0;
          return (
            <button
              key={s.id}
              onClick={() => onStageClick?.(s.id)}
              className="text-left rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-2 mb-2 min-w-0">
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-[11px] font-medium text-foreground truncate">{s.label}</span>
              </div>
              <p className="text-xl font-heading font-bold" style={{ color: s.color }}>{loading ? "…" : count}</p>
              <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: s.color }} />
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">{pct}%</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}