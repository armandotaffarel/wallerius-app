import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Plus, Search, LayoutGrid, List, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";
import OpportunityModal from "../components/crm/OpportunityModal";
import OpportunityCard from "../components/crm/OpportunityCard";
import CreateQuoteFromOpportunityDialog from "@/components/crm/CreateQuoteFromOpportunityDialog";
import BoardColumnDialog from "@/components/shared/BoardColumnDialog";
import TeamActivityPanel from "@/components/shared/TeamActivityPanel";
import PeriodFilter from "@/components/shared/PeriodFilter";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";

const BASE_STAGES = [
  { id: "lead", label: "Lead", color: "hsl(215 20% 55%)" },
  { id: "contact", label: "Contato", color: "hsl(225 72% 37%)" },
  { id: "proposal", label: "Proposta", color: "hsl(38 92% 50%)" },
  { id: "negotiation", label: "Negociação", color: "hsl(280 65% 60%)" },
];
const TERMINAL_STAGES = [
  { id: "won", label: "✅ Ganho", color: "hsl(116 47% 52%)" },
  { id: "lost", label: "❌ Perdido", color: "hsl(0 72% 51%)" },
];
const CUSTOM_COLOR = "hsl(210 10% 45%)";

export default function CRM() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [opps, setOpps] = useState([]);
  const [customStages, setCustomStages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("kanban");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [selectedSalesperson, setSelectedSalesperson] = useState(null);
  const [userMap, setUserMap] = useState({});
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [createQuoteOpp, setCreateQuoteOpp] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const promises = [
        base44.entities.CRMOpportunity.list("-updated_date", 200),
        base44.entities.BoardStage.filter({ board_type: "crm", owner_email: user?.email }),
      ];
      if (user?.role === "master") promises.push(base44.functions.invoke("listAllUsersBasic", {}));
      const [data, stages, usersRes] = await Promise.all(promises);
      setOpps(data);
      setCustomStages(stages.sort((a, b) => (a.order || 0) - (b.order || 0)));
      const users = usersRes?.data?.users;
      if (users) setUserMap(Object.fromEntries(users.map(u => [u.email, u.nickname || u.display_name || u.full_name])));
    } catch (err) {
      console.error("Erro ao carregar CRM:", err);
      toast({ title: "Erro ao carregar o CRM", description: `Não foi possível carregar os dados. ${err?.message || ""} Tente recarregar a página.`, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Subscrição realtime: quando qualquer oportunidade é criada/atualizada/removida
  // por outro usuário, recarrega a lista — mantém todos os usuários sincronizados
  // quando alguém publica uma mudança (sem precisar recarregar a página manualmente).
  useEffect(() => {
    const unsub = base44.entities.CRMOpportunity.subscribe((ev) => { if (ev && ev.type) load(); });
    return () => unsub && typeof unsub === "function" && unsub();
  }, []);

  const STAGES = useMemo(() => [
    ...BASE_STAGES,
    ...customStages.map(cs => ({ id: cs.id, label: cs.label, color: CUSTOM_COLOR, custom: true })),
    ...TERMINAL_STAGES,
  ], [customStages]);

  const periodRange = getPeriodRange(periodKey, customRange);
  const filtered = opps.filter(o =>
    (!search || o.client_name?.toLowerCase().includes(search.toLowerCase())) &&
    (!selectedSalesperson || o.salesperson_email === selectedSalesperson) &&
    isDateInRange(o.created_date, periodRange)
  );

  const byStage = (stageId) => filtered.filter(o => o.stage === stageId);

  const sellerOptions = useMemo(() => {
    const emails = [...new Set(opps.map(o => o.salesperson_email).filter(Boolean))];
    return emails
      .map(email => ({ email, label: userMap[email] || email }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [opps, userMap]);

  const onDragEnd = async (result) => {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStage = destination.droppableId;
    setOpps(prev => prev.map(o => o.id === draggableId ? { ...o, stage: newStage } : o));
    await base44.entities.CRMOpportunity.update(draggableId, { stage: newStage });
  };

  const handleSave = async (form) => {
    try {
      if (editing) {
        await base44.entities.CRMOpportunity.update(editing.id, form);
      } else {
        await base44.entities.CRMOpportunity.create({ ...form, salesperson_email: user?.email, salesperson_name: getUserDisplayName(user), reseller_id: user?.reseller_id || "" });
      }
      load();
      setEditing(null);
    } catch (err) {
      console.error("Erro ao salvar oportunidade:", err);
      toast({ title: "Erro ao salvar", description: `Não foi possível salvar a oportunidade. ${err?.message || ""} Tente novamente.`, variant: "destructive" });
    }
  };

  const handleDelete = async (id) => {
    try {
      await base44.entities.CRMOpportunity.delete(id);
      load();
    } catch (err) {
      console.error("Erro ao excluir oportunidade:", err);
      toast({ title: "Erro ao excluir", description: `Não foi possível excluir a oportunidade. ${err?.message || ""} Tente novamente.`, variant: "destructive" });
    }
  };

  const handleCreateStage = async (label) => {
    await base44.entities.BoardStage.create({
      board_type: "crm",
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
      toast({ title: "Não é possível excluir", description: "Mova as oportunidades desta coluna antes de excluí-la.", variant: "destructive" });
      return;
    }
    await base44.entities.BoardStage.delete(stage.id);
    load();
  };

  const totalEstimated = filtered.filter(o => o.stage !== "lost").reduce((s, o) => s + (o.estimated_premium || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">CRM — Pipeline de Vendas</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {filtered.filter(o => o.stage !== "lost").length} oportunidades • Pipeline: R$ {totalEstimated.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <Button onClick={() => { setEditing(null); setModalOpen(true); }} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" /> Nova Oportunidade
        </Button>
      </div>

      {user?.role === "master" && (
        <TeamActivityPanel
          items={opps}
          emailField="salesperson_email"
          nameField="salesperson_name"
          selected={selectedSalesperson}
          onSelect={setSelectedSalesperson}
          userMap={userMap}
        />
      )}

      {/* Filtros */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
        {user?.role === "master" && sellerOptions.length > 0 && (
          <Select value={selectedSalesperson || "all"} onValueChange={v => setSelectedSalesperson(v === "all" ? null : v)}>
            <SelectTrigger className="w-48 bg-muted/50 shrink-0"><SelectValue placeholder="Filtrar por vendedor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os vendedores</SelectItem>
              {sellerOptions.map(s => <SelectItem key={s.email} value={s.email}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Button variant="outline" size="icon" onClick={() => setView(v => v === "kanban" ? "list" : "kanban")} className="shrink-0">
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
          <div
            className="kanban-scrollbar"
            style={{ display: "flex", gap: "12px", overflowX: "auto", overflowY: "hidden", paddingBottom: "12px", width: "100%", height: "calc(100vh - 260px)", minHeight: "300px" }}
          >
            {STAGES.map(stage => (
              <div key={stage.id} style={{ minWidth: "260px", width: "260px", flexShrink: 0, display: "flex", flexDirection: "column", height: "100%" }}>
                <div className="bg-card border border-border rounded-xl overflow-hidden flex flex-col h-full" style={{ borderTop: `2px solid ${stage.color}` }}>
                  <div className="px-3 py-2.5 flex items-center justify-between border-b border-border/50 shrink-0">
                    <span className="text-xs font-semibold text-foreground">{stage.label}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">{byStage(stage.id).length}</span>
                      {stage.custom && (
                        <button onClick={() => handleDeleteStage(stage)} className="text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <Droppable droppableId={stage.id}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        style={{ padding: "8px", minHeight: "80px", overflowY: "auto", flex: 1 }}
                        className={`kanban-scrollbar ${snapshot.isDraggingOver ? "bg-primary/5" : ""}`}
                      >
                        {byStage(stage.id).map((opp, index) => (
                          <Draggable key={opp.id} draggableId={opp.id} index={index}>
                            {(prov) => (
                              <div
                                ref={prov.innerRef}
                                {...prov.draggableProps}
                                {...prov.dragHandleProps}
                                style={{ ...prov.draggableProps.style, marginBottom: "8px" }}
                              >
                                <OpportunityCard
                                  opp={opp}
                                  userRole={user?.role}
                                  onEdit={() => { setEditing(opp); setModalOpen(true); }}
                                  onDelete={() => handleDelete(opp.id)}
                                  onCreateQuote={(opp) => setCreateQuoteOpp(opp)}
                                />
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              </div>
            ))}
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
                  {["Cliente", "Produto", "Prêmio Est.", "Estágio", "Criado em", "Atualizado em", "Retorno", "Criado por", ""].map(h => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(o => {
                  const stage = STAGES.find(s => s.id === o.stage);
                  return (
                    <tr key={o.id} className="border-b border-border/50 hover:bg-muted/20 cursor-pointer" onClick={() => { setEditing(o); setModalOpen(true); }}>
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{o.client_name}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground capitalize">{o.product || "-"}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{o.estimated_premium ? `R$ ${o.estimated_premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-"}</td>
                      <td className="px-4 py-3 text-xs text-foreground">{stage?.label || o.stage}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{o.created_date ? new Date(o.created_date).toLocaleDateString("pt-BR") : "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{o.updated_date ? new Date(o.updated_date).toLocaleDateString("pt-BR") : "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{o.next_followup ? new Date(o.next_followup).toLocaleDateString("pt-BR") : "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground italic">{o.salesperson_name || "-"}</td>
                      <td className="px-4 py-3" />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && <div className="py-12 text-center text-sm text-muted-foreground">Nenhuma oportunidade</div>}
        </div>
      )}

      <OpportunityModal open={modalOpen} onOpenChange={setModalOpen} opp={editing} onSave={handleSave} />
      <CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={(o) => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} />
      <BoardColumnDialog open={columnDialogOpen} onOpenChange={setColumnDialogOpen} onCreate={handleCreateStage} />
    </div>
  );
}