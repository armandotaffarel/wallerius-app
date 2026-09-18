import { useState, useMemo, useEffect } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Plus, Search, LayoutGrid, List, Flag, CheckSquare, Trash2, Link2, Calendar, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getUserDisplayName } from "@/lib/userDisplay";
import CrmKpiCard from "./CrmKpiCard";
import TaskCard from "@/components/tasks/TaskCard";
import TaskModal from "@/components/tasks/TaskModal";
import TaskCompletionDialog from "@/components/tasks/TaskCompletionDialog";
import BoardColumnDialog from "@/components/shared/BoardColumnDialog";
import VincularTarefaDialog from "./VincularTarefaDialog";

const TASK_BASE_STAGES = [
  { id: "prospecting", label: "Prospecção", color: "hsl(215 20% 55%)" },
  { id: "contact", label: "Contato Realizado", color: "hsl(225 72% 37%)" },
  { id: "negotiating", label: "Em Negociação", color: "hsl(38 92% 50%)" },
  { id: "proposal", label: "Proposta Enviada", color: "hsl(280 65% 60%)" },
];
const TASK_TERMINAL_STAGES = [
  { id: "closed_won", label: "✅ Fechado", color: "hsl(116 47% 52%)" },
  { id: "closed_lost", label: "❌ Perdido", color: "hsl(0 72% 51%)" },
];
const TASK_CUSTOM_COLOR = "hsl(210 10% 45%)";
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "—");

// Aba "Tarefas" do CRM: a Gestão de Tarefas completa (Kanban + lista + filtros)
// operando a mesma entidade Task — inclui a fila de vinculação para conciliar
// registros órfãos (sem cliente/oportunidade/cotação vinculada).
export default function TarefasTab({ tasks, setTasks, opps, user, isMaster, viewAsVendedor }) {
  const { toast } = useToast();
  const [taskStages, setTaskStages] = useState([]);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("kanban");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [completionTask, setCompletionTask] = useState(null);
  const [selectedAssignee, setSelectedAssignee] = useState(null);
  const [vincularTask, setVincularTask] = useState(null);

  useEffect(() => {
    base44.entities.BoardStage.filter({ board_type: "task", owner_email: user?.email })
      .then((s) => setTaskStages(s.sort((a, b) => (a.order || 0) - (b.order || 0))))
      .catch(() => {});
  }, [user?.email]);

  const STAGES = useMemo(() => [
    ...TASK_BASE_STAGES,
    ...taskStages.map((cs) => ({ id: cs.id, label: cs.label, color: TASK_CUSTOM_COLOR, custom: true })),
    ...TASK_TERMINAL_STAGES,
  ], [taskStages]);

  const mine = isMaster && !viewAsVendedor
    ? tasks
    : tasks.filter((t) => t.assignee_email === viewAsVendedor || t.created_by_id === viewAsVendedor || t.assignee_email === user?.email);

  const filtered = mine.filter((t) =>
    (!search || t.title?.toLowerCase().includes(search.toLowerCase()) || t.client_name?.toLowerCase().includes(search.toLowerCase())) &&
    (!selectedAssignee || t.assignee_email === selectedAssignee)
  );

  const byStage = (stageId) => filtered.filter((t) => t.stage === stageId);

  const assigneeOptions = useMemo(() => {
    const emails = [...new Set(tasks.map((t) => t.assignee_email).filter(Boolean))];
    return emails.map((email) => ({ email, label: email })).sort((a, b) => a.label.localeCompare(b.label));
  }, [tasks]);

  const onDragEnd = async (result) => {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStage = destination.droppableId;
    setTasks((prev) => prev.map((t) => (t.id === draggableId ? { ...t, stage: newStage } : t)));
    await base44.entities.Task.update(draggableId, { stage: newStage });
  };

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

  const handleDelete = async (id) => { await base44.entities.Task.delete(id); setTasks((prev) => prev.filter((t) => t.id !== id)); };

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

  const handleCreateStage = async (label) => {
    await base44.entities.BoardStage.create({ board_type: "task", label, owner_email: user?.email, owner_name: getUserDisplayName(user), reseller_id: user?.reseller_id || "", order: taskStages.length });
    const s = await base44.entities.BoardStage.filter({ board_type: "task", owner_email: user?.email });
    setTaskStages(s.sort((a, b) => (a.order || 0) - (b.order || 0)));
  };

  const handleDeleteStage = async (stage) => {
    if (byStage(stage.id).length > 0) { toast({ title: "Não é possível excluir", description: "Mova as tarefas desta coluna antes de excluí-la.", variant: "destructive" }); return; }
    await base44.entities.BoardStage.delete(stage.id);
    setTaskStages((prev) => prev.filter((s) => s.id !== stage.id));
  };

  const handleLink = async (patch) => {
    if (!vincularTask) return;
    await base44.entities.Task.update(vincularTask.id, patch);
    setTasks((prev) => prev.map((t) => (t.id === vincularTask.id ? { ...t, ...patch } : t)));
    setVincularTask(null);
  };

  // Fila administrativa: registros sem vínculo (conciliação de órfãos da Luciane etc.)
  const semVinculo = isMaster && !viewAsVendedor
    ? mine.filter((t) => !t.opportunity_id && !t.client_id && !t.quotation_id)
    : [];
  const oppMap = Object.fromEntries(opps.map((o) => [o.id, o]));

  const openCount = filtered.filter((t) => !["closed_won", "closed_lost"].includes(t.stage)).length;
  const totalPipeline = filtered.filter((t) => t.stage !== "closed_lost").reduce((s, t) => s + (t.estimated_premium || 0), 0);
  const kpiConcluidas = mine.filter((t) => t.completed).length;
  const kpiAtrasadas = mine.filter((t) => !t.completed && t.due_date && new Date(t.due_date) < new Date(new Date().toDateString()));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CrmKpiCard label="Tarefas abertas" value={String(openCount)} sub={`R$ ${Math.round(totalPipeline/1000)} mil no pipeline`} tone="blue" />
        <CrmKpiCard label="Concluídas" value={String(kpiConcluidas)} sub={`${mine.length > 0 ? Math.round((kpiConcluidas / mine.length) * 100) : 0}% do total`} tone="green" />
        <CrmKpiCard label="Atrasadas" value={String(kpiAtrasadas.length)} sub="vencidas sem concluir" tone="red" />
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

      {/* Filtros */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar tarefa ou cliente..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
        {isMaster && !viewAsVendedor && assigneeOptions.length > 0 && (
          <Select value={selectedAssignee || "all"} onValueChange={(v) => setSelectedAssignee(v === "all" ? null : v)}>
            <SelectTrigger className="w-48 bg-muted/50 shrink-0"><SelectValue placeholder="Filtrar por vendedor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os vendedores</SelectItem>
              {assigneeOptions.map((a) => <SelectItem key={a.email} value={a.email}>{a.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Button variant="outline" onClick={() => { setEditing(null); setModalOpen(true); }} className="bg-primary text-primary-foreground shrink-0">
          <Plus className="h-4 w-4 mr-2" /> Nova Tarefa
        </Button>
        <Button variant="outline" size="icon" onClick={() => setView((v) => (v === "kanban" ? "list" : "kanban"))} className="shrink-0" title={view === "kanban" ? "Ver como lista" : "Ver como Kanban"}>
          {view === "kanban" ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
        </Button>
      </div>

      {/* Kanban */}
      {view === "kanban" ? (
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="kanban-scrollbar" style={{ display: "flex", gap: "12px", overflowX: "auto", overflowY: "hidden", paddingBottom: "12px", width: "100%" }}>
            {STAGES.map((stage) => {
              const stageTasks = byStage(stage.id);
              const stageTotal = stageTasks.reduce((s, t) => s + (t.estimated_premium || 0), 0);
              return (
                <div key={stage.id} style={{ minWidth: "260px", width: "260px", flexShrink: 0 }}>
                  <div className="bg-card border border-border rounded-xl overflow-hidden" style={{ borderTop: `2px solid ${stage.color}` }}>
                    <div className="px-3 py-2.5 border-b border-border/50">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-foreground">{stage.label}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">{stageTasks.length}</span>
                          {stage.custom && <button onClick={() => handleDeleteStage(stage)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-3 w-3" /></button>}
                        </div>
                      </div>
                      {stageTotal > 0 && <p className="text-[10px] text-muted-foreground mt-0.5">R$ {stageTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>}
                    </div>
                    <Droppable droppableId={stage.id}>
                      {(provided, snapshot) => (
                        <div ref={provided.innerRef} {...provided.droppableProps} style={{ padding: "8px", minHeight: "80px" }} className={snapshot.isDraggingOver ? "bg-primary/5" : ""}>
                          {stageTasks.map((task, index) => (
                            <Draggable key={task.id} draggableId={task.id} index={index}>
                              {(prov) => (
                                <div ref={prov.innerRef} {...prov.draggableProps} {...prov.dragHandleProps} style={{ ...prov.draggableProps.style, marginBottom: "8px" }}>
                                  <TaskCard task={task} userRole={user?.role} onEdit={() => { setEditing(task); setModalOpen(true); }} onDelete={() => handleDelete(task.id)} onToggleComplete={() => handleToggleComplete(task)} onToggleChecklistItem={(i) => handleToggleChecklistItem(task, i)} />
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                          {stageTasks.length === 0 && <p className="text-[11px] text-muted-foreground/50 text-center py-4">Sem tarefas</p>}
                        </div>
                      )}
                    </Droppable>
                  </div>
                </div>
              );
            })}
            <div style={{ minWidth: "140px", flexShrink: 0 }}>
              <button onClick={() => setColumnDialogOpen(true)} className="w-full h-full min-h-[80px] border border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-1.5 text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors">
                <Plus className="h-4 w-4" /><span className="text-xs">Nova Coluna</span>
              </button>
            </div>
          </div>
        </DragDropContext>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Título", "Cliente", "Produto", "Prêmio Est.", "Prioridade", "Coluna", "Data Limite", "Retorno", "Criado por", ""].map((h) => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const stage = STAGES.find((s) => s.id === t.stage);
                  const isOpen = !["closed_won", "closed_lost"].includes(t.stage);
                  const isOverdue = t.due_date && new Date(t.due_date) < new Date() && isOpen && !t.completed;
                  return (
                    <tr key={t.id} className="border-b border-border/50 cursor-pointer hover:bg-muted/20" onClick={() => { setEditing(t); setModalOpen(true); }}>
                      <td className="px-4 py-3 text-sm font-medium text-foreground flex items-center gap-1.5">
                        {isOverdue && <Flag className="h-3.5 w-3.5 text-destructive shrink-0" />}{t.title}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{t.client_name || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground capitalize">{t.product || "-"}</td>
                      <td className="px-4 py-3 text-xs text-foreground">{t.estimated_premium ? `R$ ${t.estimated_premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-"}</td>
                      <td className="px-4 py-3 text-xs"><span className={`inline-flex items-center gap-1 ${t.priority === "high" ? "text-destructive" : t.priority === "medium" ? "text-chart-3" : "text-muted-foreground"}`}><Flag className="h-3 w-3" />{t.priority === "high" ? "Alta" : t.priority === "medium" ? "Média" : "Baixa"}</span></td>
                      <td className="px-4 py-3 text-xs text-foreground">{stage?.label || t.stage || "-"}</td>
                      <td className={`px-4 py-3 text-xs ${isOverdue ? "text-destructive font-semibold" : "text-muted-foreground"}`}>{t.due_date ? new Date(t.due_date).toLocaleDateString("pt-BR") : "-"}{isOverdue && " · Vencida"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{t.return_date ? new Date(t.return_date).toLocaleDateString("pt-BR") : "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground italic">{t.assignee_name || "-"}</td>
                      <td className="px-4 py-3" />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && <div className="py-12 text-center text-sm text-muted-foreground">Nenhuma tarefa encontrada</div>}
        </div>
      )}

      <TaskModal open={modalOpen} onOpenChange={setModalOpen} task={editing} onSave={handleSave} user={user} />
      <BoardColumnDialog open={columnDialogOpen} onOpenChange={setColumnDialogOpen} onCreate={handleCreateStage} />
      <TaskCompletionDialog open={!!completionTask} onOpenChange={(v) => !v && setCompletionTask(null)} onConfirm={handleConfirmCompletion} />
      <VincularTarefaDialog open={!!vincularTask} onOpenChange={(v) => !v && setVincularTask(null)} task={vincularTask} opps={opps} onLink={handleLink} />
    </div>
  );
}