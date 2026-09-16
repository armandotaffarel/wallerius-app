import { TrendingUp, CheckCircle2, XCircle, Users, FileText } from "lucide-react";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import { normalizeStage, stageLabel, stageColor } from "@/lib/crmStageMap";

// Aba "Visão Geral" do CRM: KPIs resumidos, funil por etapa e oportunidades recentes.
export default function CrmVisaoGeralTab({ opps, userMap }) {
  const open = opps.filter((o) => !["won", "lost", "perdido", "emissao"].includes(o.stage));
  const won = opps.filter((o) => ["won", "emissao"].includes(o.stage));
  const lost = opps.filter((o) => ["lost", "perdido"].includes(o.stage));
  const pipelineValue = open.reduce((s, o) => s + (o.estimated_premium || 0), 0);
  const wonValue = won.reduce((s, o) => s + (o.estimated_premium || 0), 0);
  const withQuote = opps.filter((o) => !!o.quotation_id).length;

  // Contagem por etapa (usa estágios novos canônicos)
  const stageCounts = {};
  for (const o of opps) {
    const id = normalizeStage(o.stage);
    stageCounts[id] = (stageCounts[id] || 0) + 1;
  }
  const funnel = Object.entries(stageCounts)
    .map(([id, count]) => ({ id, count, label: stageLabel(id), color: stageColor(id) }))
    .sort((a, b) => b.count - a.count);
  const maxCount = Math.max(1, ...funnel.map((f) => f.count));

  const recent = [...opps]
    .sort((a, b) => new Date(b.updated_date || 0) - new Date(a.updated_date || 0))
    .slice(0, 6);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SalesCentralKpi icon={Users} label="Oportunidades Abertas" value={String(open.length)} tone="blue" />
        <SalesCentralKpi icon={TrendingUp} label="Pipeline (R$)" value={pipelineValue.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} tone="orange" />
        <SalesCentralKpi icon={CheckCircle2} label="Ganhas" value={String(won.length)} sub={wonValue ? `R$ ${wonValue.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}` : ""} tone="green" />
        <SalesCentralKpi icon={XCircle} label="Perdidas" value={String(lost.length)} tone="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
          <h3 className="text-sm font-heading font-semibold mb-3">Funil por Etapa</h3>
          <div className="space-y-2">
            {funnel.map((f) => (
              <div key={f.id} className="flex items-center gap-2">
                <span className="text-xs font-medium w-36 truncate" style={{ color: f.color }}>{f.label}</span>
                <div className="flex-1 h-5 bg-muted rounded-md overflow-hidden">
                  <div className="h-full rounded-md" style={{ width: `${(f.count / maxCount) * 100}%`, backgroundColor: f.color }} />
                </div>
                <span className="text-xs font-semibold w-6 text-right">{f.count}</span>
              </div>
            ))}
            {funnel.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">Sem oportunidades.</p>}
          </div>
          <div className="mt-3 pt-3 border-t border-border/60 flex items-center gap-2 text-xs text-muted-foreground">
            <FileText className="h-3.5 w-3.5 text-primary" />
            <span>{withQuote} oportunidade(s) com cotação vinculada</span>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
          <h3 className="text-sm font-heading font-semibold mb-3">Recentes</h3>
          <div className="space-y-2">
            {recent.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-border/40 last:border-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{o.client_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {stageLabel(o.stage)} · {o.salesperson_name || userMap[o.salesperson_email] || "—"}
                  </p>
                </div>
                {o.estimated_premium > 0 && (
                  <span className="text-xs font-semibold text-secondary shrink-0">
                    R$ {o.estimated_premium.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </span>
                )}
              </div>
            ))}
            {recent.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">Nenhuma oportunidade.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}