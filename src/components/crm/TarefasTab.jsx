import { useState, useMemo, useEffect } from "react";
import { Plus, Flag, Trash2, Link2, Edit, ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { getUserDisplayName } from "@/lib/userDisplay";
import CrmKpiCard from "./CrmKpiCard";
import ClientNameLink from "./ClientNameLink";
import TaskModal from "@/components/tasks/TaskModal";
import TaskCompletionDialog from "@/components/tasks/TaskCompletionDialog";
import TaskStatusChangeDialog from "@/components/tasks/TaskStatusChangeDialog";
import BoardColumnDialog from "@/components/shared/BoardColumnDialog";
import VincularTarefaDialog from "./VincularTarefaDialog";
import { formatDateTimeBR } from "@/lib/dateFormat";

const STAGE_LABELS = {
  prospecting: "Em Prospecção", contact: "Contato Realizado", negotiating: "Em Negociação",
  proposal: "Proposta Enviada", closed_won: "Negócio Fechado", closed_lost: "Negócio Perdido",
};
const STAGE_STYLE = {
  prospecting: "bg-muted text-muted-foreground border-border",
  contact: "bg-primary/10 text-primary border-primary/30",
  negotiating: "bg-chart-3/10 text-chart-3 border-chart-3/30",
  proposal: "bg-chart-4/10 text-chart-4 border-chart-4/30",
  closed_won: "bg-secondary/10 text-secondary border-secondary/30",
  closed_lost: "bg-destructive/10 text-destructive border-destructive/30",
};
const PRIORITY = { low: { label: "Baixa", cls: "text-muted-foreground" }, medium: { label: "Média", cls: "text-chart-3" }, high: { label: "Alta", cls: "text-destructive" } };
const PRODUCT_LABELS = { rural: "Rural", equipment: "Equipamentos", patrimonial: "Patrimonial", fleet: "Frota", life: "Vida", auto: "Auto", liability: "Responsabilidade", corporate: "Empresarial", other: "Outro" };
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "—");
const isOverdue = (t) => t.due_date && !t.completed && !["closed_won", "closed_lost"].includes(t.stage) && new Date(t.due_date) < new Date(new Date().toDateString());
const isDueToday = (t) => {
  if (!t.due_date || t.completed) return false;
  const d = new Date(t.due_date); const today = new Date();
  return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
};

// Aba "Tarefas" do CRM — visão em tabela (sem Kanban) no mesmo padrão visual do
// sistema, focada em fácil visualização do que está pendente pelo vendedor.
// Qualquer mudança de status exige observação obrigatória (TaskStatusChangeDialog),
// registrada no histórico da tarefa.
export default function TarefasTab({ tasks, setTasks, opps, user, isMaster, viewAsVendedor, search, responsibleFilter }) {
  const { requestDeleteConfirmation } = useDeleteGuard();
  const { toast } = useToast();
  const [taskStages, setTaskStages] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [completionTask, setCompletionTask] = useState(null);
  const [statusTask, setStatusTask] = useState(null);
  const [vincularTask, setVincularTask] = useState(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [filter, setFilter] = useState("pendentes");

  useEffect(() => {
    base44.entities.BoardStage.filter({ board_type: "task", owner_email: user?.email })
      .then((s) => setTaskStages(s.sort((a, b) => (a.order || 0) - (b.order || 0))))
      .catch(() => {});
  }, [user?.email]);

  const stageLabel = (id) => {
    const custom = taskStages.find((s) => s.id === id);
    return STAGE_LABELS[id] || custom?.label || id || "—";
  };

  // Mapa de oportunidades por id para resolver ramo/vigência da tarefa vinculada
  const oppMap = useMemo(() => Object.fromEntries(opps.map((o) => [o.id, o])), [opps]);
  const resolveRamo = (t) => {
    const opp = t.opportunity_id ? oppMap[t.opportunity_id] : null;
    return opp?.ramo || (opp?.product ? PRODUCT_LABELS[opp.product] : (t.product ? PRODUCT_LABELS[t.product] : null));
  };
  const resolveVigenciaInfo = (t) => {
    const opp = t.opportunity_id ? oppMap[t.opportunity_id] : null;
    const vig = opp?.current_policy_end_date;
    if (vig) return { label: `Vig. ${fmtDate(vig)}`, isRenewal: true };
    return { label: "Seguro novo", isRenewal: false };
  };

  const mine = isMaster && !viewAsVendedor
    ? tasks
    : tasks.filter((t) => t.assignee_email === viewAsVendedor || t.created_by_id === viewAsVendedor || t.assignee_email === user?.email);

  const term = (search || "").trim().toLowerCase();
  const filtered = mine.filter((t) =>
    (!term || t.title?.toLowerCase().includes(term) || t.client_name?.toLowerCase().includes(term) || t.assignee_name?.toLowerCase().includes(term)) &&
    (!responsibleFilter || t.assignee_email === responsibleFilter)
  );

  // Filtros de situação
  const open = filtered.filter((t) => !["closed_won", "closed_lost"].includes(t.stage) && !t.completed);
  const overdue = open.filter(isOverdue);
  const today = open.filter(isDueToday);
  const completed = filtered.filter((t) => t.completed || t.stage === "closed_won");
  const FILTERS = [
    { key: "pendentes", label: "Pendentes", list: open },
    { key: "atrasadas", label: "Atrasadas", list: overdue },
    { key: "hoje", label: "Vencem hoje", list: today },
    { key: "concluidas", label: "Concluídas", list: completed },
    { key: "todas", label: "Todas", list: filtered },
  ];
  const activeList = FILTERS.find((f) => f.key === filter)?.list || [];
  // Não concluídas no topo (atrasadas primeiro, depois por prazo crescente);
  // concluídas abaixo (mais recentes primeiro).
  const sortedActive = [...activeList].sort((a, b) => {
    const ao = !a.completed && a.stage !== "closed_won" && a.stage !== "closed_lost";
    const bo = !b.completed && b.stage !== "closed_won" && b.stage !== "closed_lost";
    if (ao !== bo) return ao ? -1 : 1;
    if (ao) {
      const aOver = isOverdue(a) ? 1 : 0, bOver = isOverdue(b) ? 1 : 0;
      if (aOver !== bOver) return bOver - aOver;
      const ad = a.due_date ? new Date(a.due_date).getTime() : Infinity;
      const bd = b.due_date ? new Date(b.due_date).getTime() : Infinity;
      return ad - bd;
    }
    const ac = a.completed_at ? new Date(a.completed_at).getTime() : 0;
    const bc = b.completed_at ? new Date(b.completed_at).getTime() : 0;
    return bc - ac;
  });

  // Fila administrativa: registros sem vínculo (conciliação de órfãos)
  const semVinculo = isMaster && !viewAsVendedor
    ? mine.filter((t) => !t.opportunity_id && !t.client_id && !t.quotation_id)
    : [];

  const totalPipeline = filtered.filter((t) => t.stage !== "closed_lost").reduce((s, t) => s + (t.estimated_premium || 0), 0);
  const kpiConcluidas = mine.filter((t) => t.completed).length;

  const handleSave = async (form) => {
    if (editing) {
      await base44.entities.Task.update(editing.id, form);
      setTasks((prev) => prev.map((x) => (x.id === editing.id ? { ...x, ...form } : x)));
    } else {
      const created = await base44.entities.Task.create({ ...form, assignee_email: user?.email, assignee_name: getUserDisplayName(user), reseller_id: user?.reseller_id || "" });
      setTasks((prev) => [created, ...prev]);
    }
    setEditing(null);
  };

  const handleDelete = async (id) => {
    requestDeleteConfirmation(async () => {
      const task = tasks.find((t) => t.id === id);
      await base44.entities.Task.delete(id);
      try {
        await base44.functions.invoke("logEntityExclusion", {
          entity_type: "task",
          entity_id: id,
          record_label: task ? `Tarefa — ${task.title || ""}` : "",
          previous_values: task || {},
        });
      } catch (e) {
        console.error("Falha ao registrar exclusão no log:", e);
      }
      setTasks((prev) => prev.filter((t) => t.id !== id));
    });
  };

  const handleToggleComplete = async (task) => {
    if (!task.completed) {
      const pending = (task.checklist || []).filter((i) => !i.done).length;
      if (pending > 0) { toast({ title: "Checklist incompleto", description: `Conclua os ${pending} passo(s) obrigatório(s) restante(s) antes de finalizar.`, variant: "destructive" }); return; }
      setCompletionTask(task); return;
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: false, completed_at: "", next_step: "", next_step_date: "", next_step_notes: "" } : t)));
    await base44.entities.Task.update(task.id, { completed: false, completed_at: "", next_step: "", next_step_date: "", next_step_notes: "" });
  };

  const handleToggleChecklistItem = async (task, index) => {
    const updatedChecklist = (task.checklist || []).map((item, i) => (i === index ? { ...item, done: !item.done } : item));
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, checklist: updatedChecklist } : t)));
    await base44.entities.Task.update(task.id, { checklist: updatedChecklist });
  };

  const handleConfirmCompletion = async ({ next_step, next_step_date, next_step_notes }) => {
    const task = completionTask;
    const updates = { completed: true, completed_at: new Date().toISOString(), next_step, next_step_date, next_step_notes };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)));
    await base44.entities.Task.update(task.id, updates);
    setCompletionTask(null);
  };

  const handleStatusChange = async (task, { stage }) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, stage } : t)));
    await base44.entities.Task.update(task.id, { stage });
    toast({ title: "Status atualizado", description: `${stageLabel(stage)} — observação registrada no histórico.` });
  };

  const handleCreateStage = async (label) => {
    await base44.entities.BoardStage.create({ board_type: "task", label, owner_email: user?.email, owner_name: getUserDisplayName(user), reseller_id: user?.reseller_id || "", order: taskStages.length });
    const s = await base44.entities.BoardStage.filter({ board_type: "task", owner_email: user?.email });
    setTaskStages(s.sort((a, b) => (a.order || 0) - (b.order || 0)));
  };

  const handleLink = async (patch) => {
    if (!vincularTask) return;
    await base44.entities.Task.update(vincularTask.id, patch);
    setTasks((prev) => prev.map((t) => (t.id === vincularTask.id ? { ...t, ...patch } : t)));
    setVincularTask(null);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CrmKpiCard label="Pendentes" value={String(open.length)} sub={`R$ ${Math.round(totalPipeline / 1000)} mil no pipeline`} tone="blue" />
        <CrmKpiCard label="Atrasadas" value={String(overdue.length)} sub="vencidas sem concluir" tone="red" />
        <CrmKpiCard label="Concluídas" value={String(kpiConcluidas)} sub={`${mine.length > 0 ? Math.round((kpiConcluidas / mine.length) * 100) : 0}% do total`} tone="green" />
        <CrmKpiCard label="Sem vínculo" value={String(semVinculo.length)} sub="pendentes de conciliação" tone="orange" />
      </div>

      {/* Fila de conciliação: registros órfãos */}
      {isMaster && !viewAsVendedor && semVinculo.length > 0 && (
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

      {/* Ação principal */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-2 flex-wrap" aria-label="Situação das tarefas">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                filter === f.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted/40"
              }`}
            >
              {f.label}
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${filter === f.key ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {f.list.length}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setColumnDialogOpen(true)} className="text-xs">
            Nova coluna
          </Button>
          <Button onClick={() => { setEditing(null); setModalOpen(true); }} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova Tarefa
          </Button>
        </div>
      </div>

      {/* Tabela de tarefas */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-muted/30">
              <tr>
                {["Tarefa / Cliente", "Status", "Prioridade", "Prazo / Retorno", "Responsável", "Ações"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedActive.map((t) => {
                const overdueT = isOverdue(t);
                const dueToday = isDueToday(t);
                const prio = PRIORITY[t.priority] || PRIORITY.medium;
                return (
                  <tr key={t.id} className={`border-t border-border/60 hover:bg-muted/20 ${t.priority === "high" && !t.completed ? "bg-destructive/5 shadow-[inset_4px_0_0_0_hsl(var(--destructive))]" : ""}`}>
                    {/* TAREFA / CLIENTE */}
                    <td className="px-5 py-4 align-top">
                      <div className="flex items-center gap-1.5">
                        {t.completed && <CheckCircle2 className="h-3.5 w-3.5 text-secondary shrink-0" />}
                        {overdueT && <Flag className="h-3.5 w-3.5 text-destructive shrink-0" />}
                        <p className={`font-medium ${t.completed ? "text-muted-foreground line-through" : "text-foreground"}`}>
                          <ClientNameLink clientId={t.client_id} name={t.client_name} fallback={t.title || "Sem cliente"} className="text-foreground hover:text-primary" />
                        </p>
                      </div>
                      {t.title && t.title !== t.client_name && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{t.title}</p>
                      )}
                      {(() => {
                        const ramo = resolveRamo(t);
                        const vig = resolveVigenciaInfo(t);
                        if (!ramo && !vig) return null;
                        return (
                          <p className="text-[11px] mt-1 flex items-center gap-1.5 flex-wrap">
                            {ramo && <span className="font-medium text-foreground/80">{ramo}</span>}
                            {ramo && <span className="text-border">·</span>}
                            <span className={vig.isRenewal ? "text-muted-foreground" : "text-secondary font-medium"}>{vig.label}</span>
                          </p>
                        );
                      })()}
                      {t.estimated_premium > 0 && <p className="text-xs text-secondary mt-0.5">R$ {t.estimated_premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>}
                    </td>
                    {/* ESTÁGIO */}
                    <td className="px-5 py-4 align-top">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STAGE_STYLE[t.stage] || "bg-muted text-muted-foreground border-border"}`}>
                        {stageLabel(t.stage)}
                      </span>
                      {t.completed && t.next_step && (
                        <p className="text-[11px] text-secondary mt-1.5">
                          {t.next_step === "nova_reuniao" ? "Nova reunião" : t.next_step === "aguardando_retorno_cliente" ? "Aguardando retorno" : t.next_step}
                          {t.next_step_date ? ` · ${fmtDate(t.next_step_date)}` : ""}
                        </p>
                      )}
                    </td>
                    {/* PRIORIDADE */}
                    <td className="px-5 py-4 align-top">
                      <span className={`inline-flex items-center gap-1 text-xs ${t.priority === "high" && !t.completed ? "bg-destructive text-destructive-foreground rounded px-2 py-0.5 font-semibold" : prio.cls}`}><Flag className="h-3 w-3" />{prio.label}</span>
                    </td>
                    {/* PRAZO / RETORNO */}
                    <td className="px-5 py-4 align-top">
                      <p className={`text-xs ${overdueT ? "text-destructive font-semibold" : dueToday ? "text-chart-3 font-semibold" : "text-muted-foreground"}`}>
                        {t.due_date ? fmtDate(t.due_date) : "—"}{overdueT ? " · Vencida" : dueToday ? " · Hoje" : ""}
                      </p>
                      {t.return_date && <p className="text-[11px] text-muted-foreground mt-0.5">Retorno: {fmtDate(t.return_date)}</p>}
                    </td>
                    {/* RESPONSÁVEL */}
                    <td className="px-5 py-4 align-top">
                      <p className="text-xs text-muted-foreground italic">{t.assignee_name || "—"}</p>
                      {t.created_date && <p className="text-[11px] text-muted-foreground/70 mt-0.5">{formatDateTimeBR(t.created_date)}</p>}
                    </td>
                    {/* AÇÕES */}
                    <td className="px-5 py-4 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => { setEditing(t); setModalOpen(true); }} className="text-xs"><Edit className="h-3.5 w-3.5 mr-1" />Editar</Button>
                        <Button size="sm" variant="outline" onClick={() => setStatusTask(t)} className="text-xs"><ArrowRight className="h-3.5 w-3.5 mr-1" />Mover</Button>
                        {t.completed ? (
                          <Button size="sm" variant="ghost" onClick={() => handleToggleComplete(t)} className="text-xs"><RotateCcw className="h-3.5 w-3.5 mr-1" />Reabrir</Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => handleToggleComplete(t)} className="text-xs"><CheckCircle2 className="h-3.5 w-3.5 mr-1" />Concluir</Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => handleDelete(t.id)} className="text-xs text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!activeList.length && (
                <tr><td colSpan={6} className="p-10 text-center text-sm text-muted-foreground">Nenhuma tarefa neste filtro.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <TaskModal open={modalOpen} onOpenChange={setModalOpen} task={editing} onSave={handleSave} user={user} />
      <BoardColumnDialog open={columnDialogOpen} onOpenChange={setColumnDialogOpen} onCreate={handleCreateStage} />
      <TaskCompletionDialog open={!!completionTask} onOpenChange={(v) => !v && setCompletionTask(null)} onConfirm={handleConfirmCompletion} />
      <TaskStatusChangeDialog open={!!statusTask} onOpenChange={(v) => !v && setStatusTask(null)} task={statusTask} customStages={taskStages} onConfirm={(payload) => handleStatusChange(statusTask, payload)} user={user} />
      <VincularTarefaDialog open={!!vincularTask} onOpenChange={(v) => !v && setVincularTask(null)} task={vincularTask} opps={opps} onLink={handleLink} />
    </div>
  );
}