import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Plus, Search, LayoutGrid, List, Trash2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";
import OpportunityModal from "../components/crm/OpportunityModal";
import OpportunityCard from "../components/crm/OpportunityCard";
import CreateQuoteFromOpportunityDialog from "@/components/crm/CreateQuoteFromOpportunityDialog";
import BoardColumnDialog from "@/components/shared/BoardColumnDialog";
import TeamActivityPanel from "@/components/shared/TeamActivityPanel";
import PeriodFilter from "@/components/shared/PeriodFilter";
import CrmVisaoGeralTab from "@/components/crm/CrmVisaoGeralTab";
import AtividadesTab from "@/components/crm/AtividadesTab";
import DesempenhoTab from "@/components/crm/DesempenhoTab";
import ConciliacaoTab from "@/components/crm/ConciliacaoTab";
import AlertasTab from "@/components/central/AlertasTab";
import CrmKpiCard from "@/components/crm/CrmKpiCard";
import { normalizeStage } from "@/lib/crmStageMap";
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
  const [tasks, setTasks] = useState([]);
  const [customStages, setCustomStages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("kanban");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  // "Ver como vendedor": master seleciona um vendedor para ver o CRM do seu ponto
  // de vista (filtra oportunidades, atividades e desempenho). Vendedores só veem o
  // próprio — viewAsVendedor travado no próprio e-mail.
  const [viewAsVendedor, setViewAsVendedor] = useState(user?.role === "vendedor" ? user?.email : null);
  const [vendedores, setVendedores] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [createQuoteOpp, setCreateQuoteOpp] = useState(null);
  const [activeTab, setActiveTab] = useState("visao");

  const isMaster = user?.role === "master";

  const load = async () => {
    setLoading(true);
    try {
      const promises = [
        base44.entities.CRMOpportunity.list("-updated_date", 200),
        base44.entities.BoardStage.filter({ board_type: "crm", owner_email: user?.email }),
        base44.entities.Task.list("-updated_date", 300),
      ];
      if (isMaster) promises.push(base44.functions.invoke("listAllUsersBasic", {}));
      const [data, stages, tasksData, usersRes] = await Promise.all(promises);
      setOpps(data);
      setTasks(tasksData);
      setCustomStages(stages.sort((a, b) => (a.order || 0) - (b.order || 0)));
      const users = usersRes?.data?.users;
      if (users) {
        setUserMap(Object.fromEntries(users.map(u => [u.email, u.nickname || u.display_name || u.full_name])));
        setVendedores(users.filter((u) => u.role === "vendedor"));
      }
    } catch (err) {
      console.error("Erro ao carregar CRM:", err);
      toast({ title: "Erro ao carregar o CRM", description: `Não foi possível carregar os dados. ${err?.message || ""} Tente recarregar a página.`, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Subscrição realtime: recarrega quando oportunidades mudam.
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
    (!viewAsVendedor || o.salesperson_email === viewAsVendedor) &&
    isDateInRange(o.created_date, periodRange)
  );

  const byStage = (stageId) => filtered.filter(o => o.stage === stageId);

  const vendedorOptions = useMemo(() =>
    vendedores
      .map(v => ({ email: v.email, label: v.nickname || v.display_name || v.full_name || v.email }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    [vendedores]);

  const vendedorLabel = useMemo(() => {
    const v = vendedores.find(x => x.email === viewAsVendedor);
    return v ? (v.nickname || v.display_name || v.full_name || v.email) : viewAsVendedor;
  }, [vendedores, viewAsVendedor]);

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
        await base44.entities.CRMOpportunity.create({ ...form, salesperson_email: viewAsVendedor || user?.email, salesperson_name: getUserDisplayName(user), reseller_id: user?.reseller_id || "" });
      }
      load();
      setEditing(null);
    } catch (err) {
      console.error("Erro ao salvar oportunidade:", err);
      toast({ title: "Erro ao salvar", description: `Não foi possível salvar. ${err?.message || ""}`, variant: "destructive" });
    }
  };

  const handleDelete = async (id) => {
    try { await base44.entities.CRMOpportunity.delete(id); load(); }
    catch (err) { toast({ title: "Erro ao excluir", variant: "destructive" }); }
  };

  const handleCreateStage = async (label) => {
    await base44.entities.BoardStage.create({ board_type: "crm", label, owner_email: user?.email, owner_name: getUserDisplayName(user), reseller_id: user?.reseller_id || "", order: customStages.length });
    load();
  };

  const handleDeleteStage = async (stage) => {
    if (byStage(stage.id).length > 0) { toast({ title: "Não é possível excluir", description: "Mova as oportunidades desta coluna antes de excluí-la.", variant: "destructive" }); return; }
    await base44.entities.BoardStage.delete(stage.id); load();
  };

  const totalEstimated = filtered.filter(o => o.stage !== "lost").reduce((s, o) => s + (o.estimated_premium || 0), 0);
  const showTeamPanel = isMaster && !viewAsVendedor;

  const isVendedorView = !!viewAsVendedor;
  const subtitleMap = {
    visao: isVendedorView
      ? "Você está vendo exatamente o que o vendedor vê dentro do CRM."
      : "Uma única tela para acompanhar vendedor, cliente, documentos, cotação e próxima ação.",
    pipeline: "Visualize a evolução de cada oportunidade até a emissão.",
    atividades: "Acompanhe contatos, reuniões, retornos e movimentações registrados pela equipe.",
    avisos: "Centralize perguntas, cobranças, confirmações e respostas vinculadas às oportunidades.",
    desempenho: "Compare execução, conversão, qualidade do acompanhamento e resultado comercial.",
    conciliacao: "Diagnóstico de vínculo entre o CRM e as cotações.",
  };
  const subtitle = subtitleMap[activeTab] || subtitleMap.visao;

  // KPIs do Pipeline
  const pipeOpen = filtered.filter(o => !["won","lost","perdido","emissao"].includes(normalizeStage(o.stage)));
  const pipeValue = pipeOpen.reduce((s,o) => s + (o.estimated_premium || 0), 0);
  const semMovPipe = pipeOpen.filter(o => { const d = o.updated_date || o.created_date; return d && (Date.now() - new Date(d).getTime()) / 86400000 > 7; });
  const prontasPipe = pipeOpen.filter(o => normalizeStage(o.stage) === "pronto_para_cotar");
  const emCotPipe = pipeOpen.filter(o => normalizeStage(o.stage) === "em_cotacao");
  const propostasPipe = pipeOpen.filter(o => ["proposta_apresentada","negociacao"].includes(normalizeStage(o.stage)));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">CRM — Operação Comercial</h1>
          <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {isMaster && vendedorOptions.length > 0 && (
            <Select value={viewAsVendedor || "equipe"} onValueChange={v => setViewAsVendedor(v === "equipe" ? null : v)}>
              <SelectTrigger className="w-56 bg-muted/50">
                <span className="inline-flex items-center gap-1.5"><Eye className="h-3.5 w-3.5 text-muted-foreground" /><SelectValue /></span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="equipe">Visão Master (equipe)</SelectItem>
                {vendedorOptions.map(s => <SelectItem key={s.email} value={s.email}>Ver como {s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Button onClick={() => { setEditing(null); setModalOpen(true); }} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova oportunidade
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="visao">Visão geral</TabsTrigger>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="atividades">Atividades</TabsTrigger>
          <TabsTrigger value="avisos">Avisos e cobranças</TabsTrigger>
          <TabsTrigger value="desempenho">Desempenho</TabsTrigger>
          {isMaster && <TabsTrigger value="conciliacao">Conciliação</TabsTrigger>}
        </TabsList>

        <TabsContent value="visao">
          {loading ? <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
            : <CrmVisaoGeralTab opps={filtered} tasks={tasks} userMap={userMap} isMaster={isMaster} viewAsVendedor={viewAsVendedor} vendedorLabel={vendedorLabel} vendedorOptions={vendedorOptions} onClearVendedor={() => setViewAsVendedor(null)} onSetVendedor={setViewAsVendedor} search={search} setSearch={setSearch} onEditOpp={(o) => { setEditing(o); setModalOpen(true); }} user={user} onReload={load} />}
        </TabsContent>

        <TabsContent value="pipeline" className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <CrmKpiCard label="Pipeline potencial" value={`R$ ${Math.round(pipeValue/1000)} mil`} sub={`${pipeOpen.length} oportunidades`} tone="blue" />
            <CrmKpiCard label="Sem movimento" value={String(semMovPipe.length)} sub="há mais de 7 dias" tone="orange" />
            <CrmKpiCard label="Prontas para cotar" value={String(prontasPipe.length)} sub="dados completos" tone="purple" />
            <CrmKpiCard label="Em cotação" value={String(emCotPipe.length)} sub={`R$ ${Math.round(emCotPipe.reduce((s,o)=>s+(o.estimated_premium||0),0)/1000)} mil potenciais`} tone="blue" />
            <CrmKpiCard label="Propostas apresentadas" value={String(propostasPipe.length)} sub={`R$ ${Math.round(propostasPipe.reduce((s,o)=>s+(o.estimated_premium||0),0)/1000)} mil potenciais`} tone="green" />
          </div>
          {/* Filtros do pipeline */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
            </div>
            <PeriodFilter value={periodKey} onChange={setPeriodKey} customRange={customRange} onCustomRangeChange={setCustomRange} />
            <Button variant="outline" size="icon" onClick={() => setView(v => v === "kanban" ? "list" : "kanban")} className="shrink-0">
              {view === "kanban" ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-48"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
          ) : view === "kanban" ? (
            <DragDropContext onDragEnd={onDragEnd}>
              <div className="kanban-scrollbar" style={{ display: "flex", gap: "12px", overflowX: "auto", overflowY: "hidden", paddingBottom: "12px", width: "100%", height: "calc(100vh - 360px)", minHeight: "300px" }}>
                {STAGES.map(stage => (
                  <div key={stage.id} style={{ minWidth: "260px", width: "260px", flexShrink: 0, display: "flex", flexDirection: "column", height: "100%" }}>
                    <div className="bg-card border border-border rounded-xl overflow-hidden flex flex-col h-full" style={{ borderTop: `2px solid ${stage.color}` }}>
                      <div className="px-3 py-2.5 flex items-center justify-between border-b border-border/50 shrink-0">
                        <span className="text-xs font-semibold text-foreground">{stage.label}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">{byStage(stage.id).length}</span>
                          {stage.custom && <button onClick={() => handleDeleteStage(stage)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-3 w-3" /></button>}
                        </div>
                      </div>
                      <Droppable droppableId={stage.id}>
                        {(provided, snapshot) => (
                          <div ref={provided.innerRef} {...provided.droppableProps} style={{ padding: "8px", minHeight: "80px", overflowY: "auto", flex: 1 }} className={`kanban-scrollbar ${snapshot.isDraggingOver ? "bg-primary/5" : ""}`}>
                            {byStage(stage.id).map((opp, index) => (
                              <Draggable key={opp.id} draggableId={opp.id} index={index}>
                                {(prov) => (
                                  <div ref={prov.innerRef} {...prov.draggableProps} {...prov.dragHandleProps} style={{ ...prov.draggableProps.style, marginBottom: "8px" }}>
                                    <OpportunityCard opp={opp} userRole={user?.role} onEdit={() => { setEditing(opp); setModalOpen(true); }} onDelete={() => handleDelete(opp.id)} onCreateQuote={(opp) => setCreateQuoteOpp(opp)} />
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
        </TabsContent>

        <TabsContent value="atividades">
          {loading ? <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
            : <AtividadesTab tasks={tasks} setTasks={setTasks} viewAsVendedor={viewAsVendedor} isMaster={isMaster} opps={opps} user={user} />}
        </TabsContent>

        <TabsContent value="avisos">
          {loading ? <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
            : <AlertasTab base={{ opportunities: filtered, tasks, quotes: [], clients: [] }} vendedores={vendedores} isVendedor={!isMaster} isMaster={isMaster} user={user} />}
        </TabsContent>

        <TabsContent value="desempenho">
          {loading ? <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
            : <DesempenhoTab opps={opps} tasks={tasks} viewAsVendedor={viewAsVendedor} isMaster={isMaster} vendedorLabel={vendedorLabel} />}
        </TabsContent>

        <TabsContent value="conciliacao">
          {isMaster && <ConciliacaoTab />}
        </TabsContent>
      </Tabs>

      <OpportunityModal open={modalOpen} onOpenChange={setModalOpen} opp={editing} onSave={handleSave} />
      <CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={(o) => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} />
      <BoardColumnDialog open={columnDialogOpen} onOpenChange={setColumnDialogOpen} onCreate={handleCreateStage} />
    </div>
  );
}