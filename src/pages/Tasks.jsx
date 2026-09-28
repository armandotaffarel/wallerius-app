import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Plus, Search, LayoutGrid, List, Flag, CheckSquare, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";
import TaskCard from "../components/tasks/TaskCard";
import TaskModal from "../components/tasks/TaskModal";
import TaskCompletionDialog from "../components/tasks/TaskCompletionDialog";
import GoogleCalendarSyncButton from "@/components/renewals/GoogleCalendarSyncButton";
import BoardColumnDialog from "@/components/shared/BoardColumnDialog";
import TeamActivityPanel from "@/components/shared/TeamActivityPanel";
import PeriodFilter from "@/components/shared/PeriodFilter";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";

const BASE_STAGES = [
  { id: "prospecting", label: "Prospecção", color: "hsl(215 20% 55%)" },
  { id: "contact", label: "Contato Realizado", color: "hsl(225 72% 37%)" },
  { id: "negotiating", label: "Em Negociação", color: "hsl(38 92% 50%)" },
  { id: "proposal", label: "Proposta Enviada", color: "hsl(280 65% 60%)" },
];
const TERMINAL_STAGES = [
  { id: "closed_won", label: "✅ Fechado", color: "hsl(116 47% 52%)" },
  { id: "closed_lost", label: "❌ Perdido", color: "hsl(0 72% 51%)" },
];
const CUSTOM_COLOR = "hsl(210 10% 45%)";

const priorityLabels = { low: "Baixa", medium: "Média", high: "Alta" };
const DUE_SOON_MS = 3 * 24 * 60 * 60 * 1000; // 3 dias

export default function Tasks() {
  const { requestDeleteConfirmation } = useDeleteGuard();
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [customStages, setCustomStages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("kanban");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [completionTask, setCompletionTask] = useState(null);
  const [selectedAssignee, setSelectedAssignee] = useState(null);
  const [userMap, setUserMap] = useState({});
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });

  const load = async () => {
    setLoading(true);
    try {
      const promises = [
        base44.entities.Task.list("-updated_date", 300),
        base44.entities.BoardStage.filter({ board_type: "task", owner_email: user?.email }),
      ];
      if (user?.role === "master") promises.push(base44.functions.invoke("listAllUsersBasic", {}));
      const [data, stages, usersRes] = await Promise.all(promises);
      setTasks(data);
      setCustomStages(stages.sort((a, b) => (a.order || 0) - (b.order || 0)));
      const users = usersRes?.data?.users;
      if (users) setUserMap(Object.fromEntries(users.map(u => [u.email, u.nickname || u.display_name || u.full_name])));
    } catch (err) {
      console.error("Erro ao carregar Tarefas:", err);
      toast({ title: "Erro ao carregar tarefas", description: `Não foi possível carregar os dados. ${err?.message || ""} Tente recarregar a página.`, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const STAGES = useMemo(() => [
    ...BASE_STAGES,
    ...customStages.map(cs => ({ id: cs.id, label: cs.label, color: CUSTOM_COLOR, custom: true })),
    ...TERMINAL_STAGES,
  ], [customStages]);

  const periodRange = getPeriodRange(periodKey, customRange);
  const filtered = tasks.filter(t =>
    (!search || t.title?.toLowerCase().includes(search.toLowerCase()) || t.client_name?.toLowerCase().includes(search.toLowerCase())) &&
    (!selectedAssignee || t.assignee_email === selectedAssignee) &&
    isDateInRange(t.created_date, periodRange)
  );

  const byStage = (stageId) => filtered.filter(t => t.stage === stageId);

  const assigneeOptions = useMemo(() => {
    const emails = [...new Set(tasks.map(t => t.assignee_email).filter(Boolean))];
    return emails
      .map(email => ({ email, label: userMap[email] || email }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [tasks, userMap]);

  const onDragEnd = async (result) => {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStage = destination.droppableId;
    setTasks(prev => prev.map(t => t.id === draggableId ? { ...t, stage: newStage } : t));
    await base44.entities.Task.update(draggableId, { stage: newStage });
  };

  const handleSave = async (form) => {
    if (editing) {
      await base44.entities.Task.update(editing.id, form);
    } else {
      await base44.entities.Task.create({ ...form, assignee_email: user?.email, assignee_name: getUserDisplayName(user), reseller_id: user?.reseller_id || "" });
    }
    load();
    setEditing(null);
  };

  const handleDelete = async (id) => {
    requestDeleteConfirmation(async () => { await base44.entities.Task.delete(id); load(); });
  };

  const handleToggleComplete = async (task) => {
    if (!task.completed) {
      const checklist = task.checklist || [];
      const pending = checklist.filter(i => !i.done).length;
      if (pending > 0) {
        toast({ title: "Checklist incompleto", description: `Conclua os ${pending} passo(s) obrigatório(s) restante(s) antes de finalizar esta tarefa.`, variant: "destructive" });
        return;
      }
      setCompletionTask(task);
      return;
    }
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, completed: false, completed_at: "", next_step: "", next_step_date: "", next_step_notes: "" } : t));
    await base44.entities.Task.update(task.id, { completed: false, completed_at: "", next_step: "", next_step_date: "", next_step_notes: "" });
  };

  const handleToggleChecklistItem = async (task, index) => {
    const updatedChecklist = (task.checklist || []).map((item, i) => i === index ? { ...item, done: !item.done } : item);
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, checklist: updatedChecklist } : t));
    await base44.entities.Task.update(task.id, { checklist: updatedChecklist });
  };

  const handleConfirmCompletion = async ({ next_step, next_step_date, next_step_notes }) => {
    const task = completionTask;
    const updates = { completed: true, completed_at: new Date().toISOString(), next_step, next_step_date, next_step_notes };
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, ...updates } : t));
    await base44.entities.Task.update(task.id, updates);
    setCompletionTask(null);
  };

  const handleCreateStage = async (label) => {
    await base44.entities.BoardStage.create({
      board_type: "task",
      label,
      owner_email: user?.email,
      owner_name: getUserDisplayName(user),
      reseller_id: user?.reseller_id || "",
      order: customStages.length,
    });
    load();
  };

  const handleDeleteStage = async (stage) => {
    if (byStage(stage.id).length > 0) {
      toast({ title: "Não é possível excluir", description: "Mova as tarefas desta coluna antes de excluí-la.", variant: "destructive" });
      return;
    }
    requestDeleteConfirmation(async () => { await base44.entities.BoardStage.delete(stage.id); load(); });
  };

  const totalPipeline = filtered
    .filter(t => t.stage !== "closed_lost")
    .reduce((s, t) => s + (t.estimated_premium || 0), 0);

  const openCount = filtered.filter(t => !["closed_won", "closed_lost"].includes(t.stage)).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground flex items-center gap-2">
            <CheckSquare className="h-6 w-6 text-primary" />
            Gestão de Tarefas
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {openCount} tarefas abertas • Pipeline: R$ {totalPipeline.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <GoogleCalendarSyncButton />
          <Button onClick={() => { setEditing(null); setModalOpen(true); }} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova Tarefa
          </Button>
        </div>
      </div>

      {user?.role === "master" && (
        <TeamActivityPanel
          items={tasks}
          emailField="assignee_email"
          nameField="assignee_name"
          selected={selectedAssignee}
          onSelect={setSelectedAssignee}
          userMap={userMap}
        />
      )}

      {/* Filtros */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar tarefa ou cliente..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 bg-muted/50"
          />
        </div>
        {user?.role === "master" && assigneeOptions.length > 0 && (
          <Select value={selectedAssignee || "all"} onValueChange={v => setSelectedAssignee(v === "all" ? null : v)}>
            <SelectTrigger className="w-48 bg-muted/50 shrink-0"><SelectValue placeholder="Filtrar por vendedor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os vendedores</SelectItem>
              {assigneeOptions.map(a => <SelectItem key={a.email} value={a.email}>{a.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Button
          variant="outline" size="icon"
          onClick={() => setView(v => v === "kanban" ? "list" : "kanban")}
          className="shrink-0"
          title={view === "kanban" ? "Ver como lista" : "Ver como Kanban"}
        >
          {view === "kanban" ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
        </Button>
      </div>

      <PeriodFilter value={periodKey} onChange={setPeriodKey} customRange={customRange} onCustomRangeChange={setCustomRange} />

      {/* Conteúdo */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : view === "kanban" ? (
        <DragDropContext onDragEnd={onDragEnd}>
          <div style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "16px", width: "100%" }}>
            {STAGES.map(stage => {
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
                          {stage.custom && (
                            <button onClick={() => handleDeleteStage(stage)} className="text-muted-foreground hover:text-destructive">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      {stageTotal > 0 && (
                        <p className="text-[10px] text-muted-foreground mt-0.5">R$ {stageTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                      )}
                    </div>
                    <Droppable droppableId={stage.id}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          style={{ padding: "8px", minHeight: "80px" }}
                          className={snapshot.isDraggingOver ? "bg-primary/5" : ""}
                        >
                          {stageTasks.map((task, index) => (
                            <Draggable key={task.id} draggableId={task.id} index={index}>
                              {(prov) => (
                                <div
                                  ref={prov.innerRef}
                                  {...prov.draggableProps}
                                  {...prov.dragHandleProps}
                                  style={{ ...prov.draggableProps.style, marginBottom: "8px" }}
                                >
                                  <TaskCard
                                    task={task}
                                    userRole={user?.role}
                                    onEdit={() => { setEditing(task); setModalOpen(true); }}
                                    onDelete={() => handleDelete(task.id)}
                                    onToggleComplete={() => handleToggleComplete(task)}
                                    onToggleChecklistItem={(index) => handleToggleChecklistItem(task, index)}
                                  />
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                          {stageTasks.length === 0 && (
                            <p className="text-[11px] text-muted-foreground/50 text-center py-4">Sem tarefas</p>
                          )}
                        </div>
                      )}
                    </Droppable>
                  </div>
                </div>
              );
            })}
            <div style={{ minWidth: "140px", flexShrink: 0 }}>
              <button
                onClick={() => setColumnDialogOpen(true)}
                className="w-full h-full min-h-[80px] border border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-1.5 text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span className="text-xs">Nova Coluna</span>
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
                  {["Título", "Cliente", "Produto", "Prêmio Est.", "Prioridade", "Coluna", "Data Limite", "Retorno", "Criado em", "Criado por", ""].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(t => {
                  const stage = STAGES.find(s => s.id === t.stage);
                  const isOpen = !["closed_won", "closed_lost"].includes(t.stage);
                  const isOverdue = t.due_date && new Date(t.due_date) < new Date() && isOpen && !t.completed;
                  const isDueSoon = t.due_date && isOpen && !t.completed && !isOverdue && (new Date(t.due_date) - new Date()) <= DUE_SOON_MS;
                  return (
                    <tr key={t.id} className={`border-b border-border/50 cursor-pointer ${isOverdue ? "bg-destructive/10 hover:bg-destructive/15" : isDueSoon ? "bg-chart-3/10 hover:bg-chart-3/15" : "hover:bg-muted/20"}`} onClick={() => { setEditing(t); setModalOpen(true); }}>
                      <td className="px-4 py-3 text-sm font-medium text-foreground flex items-center gap-1.5">
                        {isOverdue && <Flag className="h-3.5 w-3.5 text-destructive shrink-0" />}
                        {isDueSoon && <Flag className="h-3.5 w-3.5 text-chart-3 shrink-0" />}
                        {t.title}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{t.client_name || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground capitalize">{t.product || "-"}</td>
                      <td className="px-4 py-3 text-xs text-foreground">{t.estimated_premium ? `R$ ${t.estimated_premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-"}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs flex items-center gap-1 ${t.priority === "high" ? "text-destructive" : t.priority === "medium" ? "text-chart-3" : "text-muted-foreground"}`}>
                          <Flag className="h-3 w-3" /> {priorityLabels[t.priority] || "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground">{stage?.label || t.stage || "-"}</td>
                      <td className={`px-4 py-3 text-xs ${isOverdue ? "text-destructive font-semibold" : isDueSoon ? "text-chart-3 font-semibold" : "text-muted-foreground"}`}>
                        {t.due_date ? new Date(t.due_date).toLocaleDateString("pt-BR") : "-"}
                        {isOverdue && " · Vencida"}
                        {isDueSoon && " · Vence em breve"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{t.return_date ? new Date(t.return_date).toLocaleDateString("pt-BR") : "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{t.created_date ? new Date(t.created_date).toLocaleDateString("pt-BR") : "-"}</td>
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
    </div>
  );
}