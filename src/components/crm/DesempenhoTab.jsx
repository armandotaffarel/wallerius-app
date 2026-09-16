import { TrendingUp, Target, CheckCircle2, AlertCircle, Activity, Percent } from "lucide-react";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import { normalizeStage, stageLabel, stageColor } from "@/lib/crmStageMap";
import CrmKpiCard from "./CrmKpiCard";

const safeNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// Aba "Desempenho" do CRM: métricas comerciais do vendedor selecionado (ou da
// equipe quando master sem "Ver como vendedor"). Deriva dos dados já carregados
// no CRM (oportunidades + tarefas) — sem recarregar apólices/cotações.
export default function DesempenhoTab({ opps, tasks, viewAsVendedor, isMaster, vendedorLabel }) {
  const scoped = isMaster && !viewAsVendedor
    ? opps
    : opps.filter((o) => o.salesperson_email === viewAsVendedor);

  const open = scoped.filter((o) => !["won", "lost", "perdido", "emissao"].includes(o.stage));
  const won = scoped.filter((o) => ["won", "emissao"].includes(o.stage));
  const lost = scoped.filter((o) => ["lost", "perdido"].includes(o.stage));
  const pipelineValue = open.reduce((s, o) => s + safeNum(o.estimated_premium), 0);
  const wonValue = won.reduce((s, o) => s + safeNum(o.estimated_premium), 0);
  const conversion = scoped.length > 0 ? Math.round((won.length / scoped.length) * 100) : 0;

  const myTasks = isMaster && !viewAsVendedor
    ? tasks
    : tasks.filter((t) => t.assignee_email === viewAsVendedor);
  const tasksDone = myTasks.filter((t) => t.completed).length;
  const tasksOverdue = myTasks.filter((t) => !t.completed && t.due_date && new Date(t.due_date) < new Date(new Date().toDateString())).length;
  const execution = myTasks.length > 0 ? Math.round((tasksDone / myTasks.length) * 100) : 0;

  // Funil do escopo
  const stageCounts = {};
  for (const o of scoped) {
    const id = normalizeStage(o.stage);
    stageCounts[id] = (stageCounts[id] || 0) + 1;
  }
  const funnel = Object.entries(stageCounts)
    .map(([id, count]) => ({ id, count, label: stageLabel(id), color: stageColor(id) }))
    .sort((a, b) => b.count - a.count);
  const maxCount = Math.max(1, ...funnel.map((f) => f.count));

  const title = isMaster && !viewAsVendedor ? "Desempenho da Equipe" : `Desempenho — ${vendedorLabel || viewAsVendedor}`;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-heading font-semibold">{title}</h3>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <CrmKpiCard label="Prêmio emitido" value={`R$ ${Math.round(wonValue/1000)} mil`} sub="no período selecionado" tone="green" />
        <CrmKpiCard label="Pipeline potencial" value={`R$ ${Math.round(pipelineValue/1000)} mil`} sub={`${open.length} oportunidades`} tone="blue" />
        <CrmKpiCard label="Conversão em emissão" value={`${conversion}%`} sub={`${won.length} de ${won.length + lost.length}`} tone="blue" />
        <CrmKpiCard label="Tempo até 1º contato" value="—" sub="meta: até 4 horas" tone="orange" />
        <CrmKpiCard label="Atividades concluídas" value={`${execution}%`} sub={`${tasksDone} de ${myTasks.length}`} tone="purple" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
          <h4 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /> Execução de Atividades</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Concluídas</span>
              <span className="text-sm font-semibold text-secondary">{tasksDone}/{myTasks.length}</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-secondary rounded-full" style={{ width: `${execution}%` }} />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-muted-foreground inline-flex items-center gap-1"><AlertCircle className="h-3 w-3 text-destructive" /> Vencidas</span>
              <span className="text-sm font-semibold text-destructive">{tasksOverdue}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-secondary" /> Execução</span>
              <span className="text-sm font-semibold">{execution}%</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-4 shadow-soft">
          <h4 className="text-sm font-heading font-semibold mb-3">Funil</h4>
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
            {funnel.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">Sem oportunidades no escopo.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}