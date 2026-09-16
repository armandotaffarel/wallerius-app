import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckSquare, ExternalLink, Plus, Calendar, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { normalizeStage, stageLabel } from "@/lib/crmStageMap";
import CrmKpiCard from "./CrmKpiCard";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "—");

// Aba "Atividades" do CRM: lista as tarefas (Task) do vendedor selecionado,
// com toggle de conclusão e vínculo à oportunidade/cotação. Usa a mesma entidade
// Task da Gestão de Tarefas — fonte única de atividades.
export default function AtividadesTab({ tasks, setTasks, viewAsVendedor, isMaster, opps }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [filter, setFilter] = useState("aberta"); // aberta | concluida | todas

  const mine = isMaster && !viewAsVendedor
    ? tasks
    : tasks.filter((t) => t.assignee_email === viewAsVendedor || t.created_by_id === viewAsVendedor);

  const oppMap = Object.fromEntries(opps.map((o) => [o.id, o]));

  const filtered = mine.filter((t) =>
    filter === "aberta" ? !t.completed : filter === "concluida" ? t.completed : true
  );

  const _todayStr = new Date().toDateString();
  const kpiHoje = mine.filter((t) => t.due_date && new Date(t.due_date).toDateString() === _todayStr);
  const kpiHojePend = kpiHoje.filter((t) => !t.completed).length;
  const kpiConcluidas = mine.filter((t) => t.completed).length;
  const kpiAtrasadas = mine.filter((t) => !t.completed && t.due_date && new Date(t.due_date) < new Date(_todayStr));
  const kpiAtrasadas7 = kpiAtrasadas.filter((t) => (Date.now() - new Date(t.due_date).getTime()) / 86400000 > 7).length;
  const kpiSemResultado = mine.filter((t) => !t.completed && t.due_date && (Date.now() - new Date(t.due_date).getTime()) / 86400000 > 3).length;
  const kpiPct = mine.length > 0 ? Math.round((kpiConcluidas / mine.length) * 100) : 0;

  const toggleComplete = async (t) => {
    const completed = !t.completed;
    const patch = { completed, completed_at: completed ? new Date().toISOString() : "" };
    setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));
    try {
      await base44.entities.Task.update(t.id, patch);
    } catch (e) {
      setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, completed: !completed } : x)));
      toast({ title: "Erro ao atualizar atividade", variant: "destructive" });
    }
  };

  const overdue = (t) => !t.completed && t.due_date && new Date(t.due_date) < new Date(new Date().toDateString());

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <CrmKpiCard label="Programadas hoje" value={String(kpiHoje.length)} sub={`${kpiHojePend} pendentes`} tone="blue" />
        <CrmKpiCard label="Concluídas" value={String(kpiConcluidas)} sub={`${kpiPct}% da agenda`} tone="green" />
        <CrmKpiCard label="Atrasadas" value={String(kpiAtrasadas.length)} sub={`${kpiAtrasadas7} há mais de 7 dias`} tone="red" />
        <CrmKpiCard label="Contatos registrados" value={String(mine.length)} sub="atividades no período" tone="orange" />
        <CrmKpiCard label="Sem resultado" value={String(kpiSemResultado)} sub="tentativas sem resposta" tone="purple" />
      </div>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1 bg-muted/60 rounded-lg p-0.5">
          {["aberta", "concluida", "todas"].map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1 rounded text-xs font-medium ${filter === f ? "bg-card shadow-soft text-foreground" : "text-muted-foreground"}`}>
              {f === "aberta" ? "Em aberto" : f === "concluida" ? "Concluídas" : "Todas"}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate("/tasks")} className="h-8 text-xs">
          <Plus className="h-3.5 w-3.5 mr-1.5" /> Nova atividade
        </Button>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-soft">
        <div className="divide-y divide-border/60 max-h-[520px] overflow-y-auto kanban-scrollbar">
          {filtered.map((t) => {
            const opp = t.opportunity_id ? oppMap[t.opportunity_id] : null;
            const isOverdue = overdue(t);
            return (
              <div key={t.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted/30">
                <button onClick={() => toggleComplete(t)} className={`mt-0.5 h-4 w-4 rounded border-2 shrink-0 flex items-center justify-center transition-colors ${t.completed ? "bg-secondary border-secondary text-white" : "border-border hover:border-secondary"}`} title={t.completed ? "Reabrir" : "Concluir"}>
                  {t.completed && <CheckSquare className="h-3 w-3" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${t.completed ? "line-through text-muted-foreground" : ""}`}>{t.title}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                    {t.client_name && <span>{t.client_name}</span>}
                    {t.assignee_name && <span>· {t.assignee_name}</span>}
                    {t.due_date && (
                      <span className={`inline-flex items-center gap-1 ${isOverdue ? "text-destructive font-medium" : ""}`}>
                        <Calendar className="h-3 w-3" /> {fmtDate(t.due_date)}
                      </span>
                    )}
                    {isOverdue && <span className="inline-flex items-center gap-1 text-destructive"><AlertCircle className="h-3 w-3" /> vencida</span>}
                  </p>
                  {opp && (
                    <button onClick={() => navigate("/crm")} className="mt-1 text-[11px] text-primary hover:underline inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" /> {opp.client_name} · {stageLabel(opp.stage)}
                    </button>
                  )}
                </div>
                {t.quotation_id && (
                  <button onClick={() => navigate(`/quote-process?id=${t.quotation_id}`)} className="text-[11px] text-primary hover:underline shrink-0" title="Abrir cotação">
                    Cotação
                  </button>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-10">Nenhuma atividade {filter === "aberta" ? "em aberto" : filter === "concluida" ? "concluída" : ""}.</p>}
        </div>
      </div>
    </div>
  );
}