import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckSquare, ExternalLink, Plus, Calendar, AlertCircle, Pencil, Link2, Flag } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { normalizeStage, stageLabel } from "@/lib/crmStageMap";
import { getUserDisplayName } from "@/lib/userDisplay";
import CrmKpiCard from "./CrmKpiCard";
import TaskModal from "@/components/tasks/TaskModal";
import TaskCompletionDialog from "@/components/tasks/TaskCompletionDialog";
import VincularTarefaDialog from "./VincularTarefaDialog";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "—");

// Aba "Atividades" do CRM: opera EXATAMENTE a mesma entidade Task da Gestão de Tarefas
// (fonte única). Editar/concluir/reagendar aqui reflete imediatamente em /tasks e vice-versa.
export default function AtividadesTab({ tasks, setTasks, viewAsVendedor, isMaster, opps, user }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [filter, setFilter] = useState("aberta"); // aberta | concluida | atrasada | semresultado | todas
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [completionTask, setCompletionTask] = useState(null);
  const [vincularTask, setVincularTask] = useState(null);

  const mine = isMaster && !viewAsVendedor
    ? tasks
    : tasks.filter((t) => t.assignee_email === viewAsVendedor || t.created_by_id === viewAsVendedor);

  const oppMap = Object.fromEntries(opps.map((o) => [o.id, o]));

  const todayStr = new Date().toDateString();
  const kpiHoje = mine.filter((t) => t.due_date && new Date(t.due_date).toDateString() === todayStr);
  const kpiHojePend = kpiHoje.filter((t) => !t.completed).length;
  const kpiConcluidas = mine.filter((t) => t.completed).length;
  const kpiAtrasadas = mine.filter((t) => !t.completed && t.due_date && new Date(t.due_date) < new Date(todayStr));
  const kpiAtrasadas7 = kpiAtrasadas.filter((t) => (Date.now() - new Date(t.due_date).getTime()) / 86400000 > 7).length;
  const kpiSemResultado = mine.filter((t) => !t.completed && t.due_date && (Date.now() - new Date(t.due_date).getTime()) / 86400000 > 3);
  const kpiPct = mine.length > 0 ? Math.round((kpiConcluidas / mine.length) * 100) : 0;

  const filtered = mine.filter((t) => {
    if (filter === "aberta") return !t.completed;
    if (filter === "concluida") return t.completed;
    if (filter === "atrasada") return !t.completed && t.due_date && new Date(t.due_date) < new Date(todayStr);
    if (filter === "semresultado") return !t.completed && t.due_date && (Date.now() - new Date(t.due_date).getTime()) / 86400000 > 3;
    return true;
  });

  // Tarefas sem vínculo (fila administrativa) — Master/Admin
  const semVinculo = mine.filter((t) => !t.opportunity_id && !t.client_id && !t.quotation_id);

  // ===== operações na mesma entidade Task =====
  const handleSave = async (form) => {
    if (editing) {
      await base44.entities.Task.update(editing.id, form);
      setTasks((prev) => prev.map((x) => (x.id === editing.id ? { ...x, ...form } : x)));
    } else {
      const created = await base44.entities.Task.create({
        ...form, assignee_email: user?.email, assignee_name: getUserDisplayName(user), reseller_id: user?.reseller_id || "",
      });
      setTasks((prev) => [created, ...prev]);
    }
    setEditing(null);
  };

  const handleToggleComplete = async (task) => {
    if (!task.completed) {
      const pending = (task.checklist || []).filter((i) => !i.done).length;
      if (pending > 0) {
        toast({ title: "Checklist incompleto", description: `Conclua os ${pending} passo(s) obrigatório(s) restante(s) antes de finalizar.`, variant: "destructive" });
        return;
      }
      setCompletionTask(task);
      return;
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: false, completed_at: "", next_step: "", next_step_date: "", next_step_notes: "" } : t)));
    await base44.entities.Task.update(task.id, { completed: false, completed_at: "", next_step: "", next_step_date: "", next_step_notes: "" });
  };

  const handleConfirmCompletion = async ({ next_step, next_step_date, next_step_notes }) => {
    const task = completionTask;
    const updates = { completed: true, completed_at: new Date().toISOString(), next_step, next_step_date, next_step_notes };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)));
    await base44.entities.Task.update(task.id, updates);
    setCompletionTask(null);
  };

  const handleLink = async (patch) => {
    if (!vincularTask) return;
    await base44.entities.Task.update(vincularTask.id, patch);
    setTasks((prev) => prev.map((t) => (t.id === vincularTask.id ? { ...t, ...patch } : t)));
  };

  const overdue = (t) => !t.completed && t.due_date && new Date(t.due_date) < new Date(new Date().toDateString());

  const filterChips = [
    { id: "aberta", label: "Em aberto" },
    { id: "concluida", label: "Concluídas" },
    { id: "atrasada", label: "Atrasadas" },
    { id: "semresultado", label: "Sem resultado" },
    { id: "todas", label: "Todas" },
  ];

  // Não concluídas no topo (atrasadas primeiro, depois por prazo crescente);
  // concluídas abaixo (mais recentes primeiro).
  const sortedFiltered = [...filtered].sort((a, b) => {
    const ao = !a.completed, bo = !b.completed;
    if (ao !== bo) return ao ? -1 : 1;
    if (ao) {
      const aOver = overdue(a) ? 1 : 0, bOver = overdue(b) ? 1 : 0;
      if (aOver !== bOver) return bOver - aOver;
      const ad = a.due_date ? new Date(a.due_date).getTime() : Infinity;
      const bd = b.due_date ? new Date(b.due_date).getTime() : Infinity;
      return ad - bd;
    }
    const ac = a.completed_at ? new Date(a.completed_at).getTime() : 0;
    const bc = b.completed_at ? new Date(b.completed_at).getTime() : 0;
    return bc - ac;
  });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <CrmKpiCard label="Programadas hoje" value={String(kpiHoje.length)} sub={`${kpiHojePend} pendentes`} tone="blue" />
        <CrmKpiCard label="Concluídas" value={String(kpiConcluidas)} sub={`${kpiPct}% da agenda`} tone="green" />
        <CrmKpiCard label="Atrasadas" value={String(kpiAtrasadas.length)} sub={`${kpiAtrasadas7} há mais de 7 dias`} tone="red" />
        <CrmKpiCard label="Contatos registrados" value={String(mine.length)} sub="atividades no período" tone="orange" />
        <CrmKpiCard label="Sem resultado" value={String(kpiSemResultado.length)} sub="tentativas sem resposta" tone="purple" />
      </div>

      {/* Fila administrativa: Registros pendentes de vinculação (Master/Admin) */}
      {isMaster && semVinculo.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-sm font-heading font-semibold text-amber-900">Registros pendentes de vinculação</h3>
              <p className="text-[11px] text-amber-800/80">{semVinculo.length} tarefa(s) sem cliente, oportunidade ou cotação vinculada — confira e vincule manualmente.</p>
            </div>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto kanban-scrollbar">
            {semVinculo.slice(0, 15).map((t) => (
              <div key={t.id} className="flex items-center gap-2 bg-white/70 rounded-lg px-3 py-2">
                <Flag className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{t.title}</p>
                  <p className="text-[11px] text-muted-foreground">{t.client_name || "Sem cliente"} · {t.assignee_name || "Sem responsável"} · criada {fmtDate(t.created_date)}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setVincularTask(t)} className="h-7 text-xs border-amber-300 text-amber-900 hover:bg-amber-100 shrink-0">
                  <Link2 className="h-3.5 w-3.5 mr-1" /> Vincular
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1 bg-muted/60 rounded-lg p-0.5 flex-wrap">
          {filterChips.map((f) => (
            <button key={f.id} onClick={() => setFilter(f.id)} className={`px-3 py-1 rounded text-xs font-medium ${filter === f.id ? "bg-card shadow-soft text-foreground" : "text-muted-foreground"}`}>
              {f.label}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => { setEditing(null); setModalOpen(true); }} className="h-8 text-xs">
          <Plus className="h-3.5 w-3.5 mr-1.5" /> Nova atividade
        </Button>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-soft">
        <div className="divide-y divide-border/60 max-h-[520px] overflow-y-auto kanban-scrollbar">
          {sortedFiltered.map((t) => {
            const opp = t.opportunity_id ? oppMap[t.opportunity_id] : null;
            const isOverdue = overdue(t);
            const unlinked = !t.opportunity_id && !t.client_id && !t.quotation_id;
            return (
              <div key={t.id} className={`px-4 py-3 flex items-start gap-3 hover:bg-muted/30 border-l-4 ${t.priority === "high" && !t.completed ? "border-l-destructive bg-destructive/5" : "border-l-transparent"}`}>
                <button onClick={() => handleToggleComplete(t)} className={`mt-0.5 h-4 w-4 rounded border-2 shrink-0 flex items-center justify-center transition-colors ${t.completed ? "bg-secondary border-secondary text-white" : "border-border hover:border-secondary"}`} title={t.completed ? "Reabrir" : "Concluir"}>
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
                    {t.priority === "high" && <span className="inline-flex items-center gap-1 bg-destructive text-destructive-foreground rounded px-1.5 py-0.5 text-[10px] font-semibold"><Flag className="h-3 w-3" /> Alta</span>}
                    {unlinked && isMaster && <span className="text-amber-700">· sem vínculo</span>}
                  </p>
                  {opp && (
                    <button onClick={() => navigate("/crm")} className="mt-1 text-[11px] text-primary hover:underline inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" /> {opp.client_name} · {stageLabel(opp.stage)}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {unlinked && isMaster && (
                    <button onClick={() => setVincularTask(t)} className="text-[11px] text-amber-700 hover:text-amber-900 inline-flex items-center gap-1 px-1.5" title="Vincular">
                      <Link2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {t.quotation_id && (
                    <button onClick={() => navigate(`/processo-cotacao?id=${t.quotation_id}`)} className="text-[11px] text-primary hover:underline px-1.5" title="Abrir cotação">
                      Cotação
                    </button>
                  )}
                  <button onClick={() => { setEditing(t); setModalOpen(true); }} className="text-muted-foreground hover:text-foreground px-1.5" title="Editar">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-10">Nenhuma atividade neste filtro.</p>}
        </div>
      </div>

      <TaskModal open={modalOpen} onOpenChange={setModalOpen} task={editing} onSave={handleSave} user={user} />
      <TaskCompletionDialog open={!!completionTask} onOpenChange={(v) => !v && setCompletionTask(null)} onConfirm={handleConfirmCompletion} />
      <VincularTarefaDialog open={!!vincularTask} onOpenChange={(v) => !v && setVincularTask(null)} task={vincularTask} opps={opps} onLink={handleLink} />
    </div>
  );
}