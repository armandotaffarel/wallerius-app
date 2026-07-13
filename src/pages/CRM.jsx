import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Plus, Search, LayoutGrid, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import OpportunityModal from "../components/crm/OpportunityModal";
import OpportunityCard from "../components/crm/OpportunityCard";

const STAGES = [
  { id: "lead", label: "Lead" },
  { id: "contact", label: "Contato" },
  { id: "proposal", label: "Proposta" },
  { id: "negotiation", label: "Negociação" },
  { id: "won", label: "✅ Ganho" },
  { id: "lost", label: "❌ Perdido" },
];

const STAGE_COLORS = {
  lead: "hsl(215 20% 55%)",
  contact: "hsl(225 72% 37%)",
  proposal: "hsl(38 92% 50%)",
  negotiation: "hsl(280 65% 60%)",
  won: "hsl(116 47% 52%)",
  lost: "hsl(0 72% 51%)",
};

export default function CRM() {
  const { user } = useOutletContext();
  const [opps, setOpps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("kanban");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.CRMOpportunity.list("-updated_date", 200);
    setOpps(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = opps.filter(o =>
    !search || o.client_name?.toLowerCase().includes(search.toLowerCase())
  );

  const byStage = (stageId) => filtered.filter(o => o.stage === stageId);

  const onDragEnd = async (result) => {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStage = destination.droppableId;
    setOpps(prev => prev.map(o => o.id === draggableId ? { ...o, stage: newStage } : o));
    await base44.entities.CRMOpportunity.update(draggableId, { stage: newStage });
  };

  const handleSave = async (form) => {
    if (editing) {
      await base44.entities.CRMOpportunity.update(editing.id, form);
    } else {
      await base44.entities.CRMOpportunity.create({ ...form, salesperson_email: user?.email, salesperson_name: user?.full_name, reseller_id: user?.reseller_id || "" });
    }
    load();
    setEditing(null);
  };

  const handleDelete = async (id) => {
    await base44.entities.CRMOpportunity.delete(id);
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

      {/* Filtros */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
        <Button variant="outline" size="icon" onClick={() => setView(v => v === "kanban" ? "list" : "kanban")} className="shrink-0">
          {view === "kanban" ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
        </Button>
      </div>

      {/* Conteúdo */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : view === "kanban" ? (
        <DragDropContext onDragEnd={onDragEnd}>
          <div style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "16px", width: "100%" }}>
            {STAGES.map(stage => (
              <div key={stage.id} style={{ minWidth: "260px", width: "260px", flexShrink: 0 }}>
                <div className="bg-card border border-border rounded-xl overflow-hidden" style={{ borderTop: `2px solid ${STAGE_COLORS[stage.id]}` }}>
                  <div className="px-3 py-2.5 flex items-center justify-between border-b border-border/50">
                    <span className="text-xs font-semibold text-foreground">{stage.label}</span>
                    <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">{byStage(stage.id).length}</span>
                  </div>
                  <Droppable droppableId={stage.id}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        style={{ padding: "8px", minHeight: "80px" }}
                        className={snapshot.isDraggingOver ? "bg-primary/5" : ""}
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
          </div>
        </DragDropContext>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Cliente", "Produto", "Prêmio Est.", "Estágio", "Follow-up", ...(user?.role === "master" ? ["Criado por"] : []), ""].map(h => (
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
                      <td className="px-4 py-3 text-xs text-foreground">{stage?.label}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{o.next_followup ? new Date(o.next_followup).toLocaleDateString("pt-BR") : "-"}</td>
                      {user?.role === "master" && <td className="px-4 py-3 text-xs text-muted-foreground italic">{o.salesperson_name || "-"}</td>}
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
    </div>
  );
}