import { useState, useEffect, useMemo } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { useQueryClient } from '@tanstack/react-query';
import CrmRecordsTable from '@/components/crm/CrmRecordsTable';
import CrmAgendaTab from '@/components/crm/CrmAgendaTab';
import CrmExpiryTab from '@/components/crm/CrmExpiryTab';
import CrmGuidedForm from '@/components/crm/CrmGuidedForm';
import CrmOpportunityDetail from '@/components/crm/CrmOpportunityDetail';
import crmGuidedSave from '@/lib/crmGuidedSave';
import CrmPipelineTab from '@/components/crm/CrmPipelineTab';
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Plus, LayoutGrid, List, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";
import OpportunityCard from "../components/crm/OpportunityCard";
import CreateQuoteFromOpportunityDialog from "@/components/crm/CreateQuoteFromOpportunityDialog";
import BoardColumnDialog from "@/components/shared/BoardColumnDialog";
import TeamActivityPanel from "@/components/shared/TeamActivityPanel";
import PeriodFilter from "@/components/shared/PeriodFilter";
import TarefasTab from "@/components/crm/TarefasTab";
import DesempenhoTab from "@/components/crm/DesempenhoTab";
import ConciliacaoTab from "@/components/crm/ConciliacaoTab";
import AlertasTab from "@/components/central/AlertasTab";
import CrmKpiCard from "@/components/crm/CrmKpiCard";
import CrmTabBar from "@/components/crm/CrmTabBar";
import CrmQuickFilters from "@/components/crm/CrmQuickFilters";
import ClientNameLink from "@/components/crm/ClientNameLink";
import { normalizeStage, CRM_STAGES_NEW } from "@/lib/crmStageMap";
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
  const [responsibleFilter, setResponsibleFilter] = useState(null);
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
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(['agenda','pipeline','tarefas','avisos','vencimentos'].includes(params.get('tab')) ? params.get('tab') : 'registros');
  const [selected, setSelected] = useState(null);
  const [contactOnly, setContactOnly] = useState(false);
  const [detailError, setDetailError] = useState('');
  useEffect(() => {
    const id = params.get('opportunity');
    if (id) base44.entities.CRMOpportunity.get(id).then(setSelected).catch(() => setDetailError('Não foi possível abrir esta oportunidade.'));
  }, [params]);
  const openContact = (opp) => { setEditing(opp); setContactOnly(true); setModalOpen(true); };
  const openEditor = (opp) => { setEditing(opp); setContactOnly(false); setModalOpen(true); };
  const backToRecords = () => { setSelected(null); setActiveTab('registros'); setParams({}); };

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
    ...CRM_STAGES_NEW.map(stage => {
      const legacy = [...BASE_STAGES, ...TERMINAL_STAGES].find(item => normalizeStage(item.id) === stage.id);
      return legacy || stage;
    }),
    ...customStages.map(cs => ({ id: cs.id, label: cs.label, color: CUSTOM_COLOR, custom: true })),
  ], [customStages]);

  const periodRange = getPeriodRange(periodKey, customRange);
  const term = search.trim().toLowerCase();
  const filtered = opps.filter(o =>
    (!term || o.client_name?.toLowerCase().includes(term) || o.salesperson_name?.toLowerCase().includes(term) || o.property_name?.toLowerCase().includes(term)) &&
    (!viewAsVendedor || o.salesperson_email === viewAsVendedor) &&
    (!responsibleFilter || o.salesperson_email === responsibleFilter) &&
    isDateInRange(o.created_date, periodRange)
  );

  const byStage = (stageId) => filtered.filter(o => o.stage === stageId);

  const vendedorOptions = useMemo(() =>
    vendedores
      .map(v => ({ email: v.email, label: v.nickname || v.display_name || v.full_name || v.email, reseller_id: v.reseller_id }))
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

  const handleSave = async (form, isContactOnly) => {
    const owner = vendedorOptions.find(v => v.email === viewAsVendedor);
    const saved = await crmGuidedSave(form, editing, user, owner, isContactOnly);
    await Promise.all(['crm-records','crm-count','crm-dashboard'].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
    setModalOpen(false); setContactOnly(false); setEditing(null); setSelected(saved);
    load();
    toast({ title: isContactOnly ? 'Contato registrado' : 'Oportunidade salva' });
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
    if (await base44.entities.CRMOpportunity.count({ stage: stage.id }) > 0) { toast({ title: "Não é possível excluir", description: "Mova as oportunidades desta coluna antes de excluí-la.", variant: "destructive" }); return; }
    await base44.entities.BoardStage.delete(stage.id); load();
  };

  const totalEstimated = filtered.filter(o => o.stage !== "lost").reduce((s, o) => s + (o.estimated_premium || 0), 0);
  const showTeamPanel = isMaster && !viewAsVendedor;

  const isVendedorView = !!viewAsVendedor;
  const subtitleMap = {
    registros: 'Contatos, oportunidades e históricos no mesmo lugar. A gestão da equipe fica no Dashboard.',
    agenda: 'Organize retornos combinados, iniciativas próprias e novas tentativas.',
    vencimentos: 'Acompanhe os vencimentos informados nas oportunidades do CRM.',
    visao: isVendedorView
      ? "Você está vendo exatamente o que o vendedor vê dentro do CRM."
      : "Uma única tela para acompanhar vendedor, cliente, documentos, cotação e próxima ação.",
    pipeline: "Visualize a evolução de cada oportunidade até a emissão.",
    tarefas: "Gestão de tarefas — acompanhe pendências, prazos e conciliação de registros vinculados ao CRM.",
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

  if (modalOpen) return <CrmGuidedForm key={`${editing?.id || 'new'}-${contactOnly}`} opp={editing} contactOnly={contactOnly} ownerLabel={editing?.salesperson_name || vendedorLabel || getUserDisplayName(user)} onSave={handleSave} onCancel={() => { setModalOpen(false); setContactOnly(false); }} />;
  if (selected) return <><CrmOpportunityDetail opp={selected} onBack={backToRecords} onEdit={openEditor} onContact={openContact} onQuote={setCreateQuoteOpp} /><CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={o => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} /></>;
  return (
    <div className="space-y-5 min-w-0">
      {detailError && <p role="alert" className="text-sm text-destructive">{detailError}</p>}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">CRM — Operação Comercial</h1>
          <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => openEditor(null)} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova oportunidade
          </Button>
        </div>
      </div>

      <CrmQuickFilters
        search={search}
        setSearch={setSearch}
        responsibleFilter={responsibleFilter}
        setResponsibleFilter={(value) => { setResponsibleFilter(value); if (isMaster) setViewAsVendedor(null); }}
        vendedorOptions={vendedorOptions}
        isMaster={isMaster}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <CrmTabBar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isMaster={isMaster}
          viewAsVendedor={viewAsVendedor}
          setViewAsVendedor={(value) => { setViewAsVendedor(value); setResponsibleFilter(null); }}
          vendedorOptions={vendedorOptions}
        />

        <TabsContent value="registros"><CrmRecordsTable user={user} seller={viewAsVendedor || responsibleFilter} search={search} onOpen={setSelected} onQuote={setCreateQuoteOpp} /></TabsContent>
        <TabsContent value="agenda"><CrmAgendaTab user={user} seller={viewAsVendedor || responsibleFilter} search={search} onOpen={setSelected} onContact={openContact} /></TabsContent>
        <TabsContent value="vencimentos"><CrmExpiryTab user={user} seller={viewAsVendedor || responsibleFilter} search={search} onOpen={setSelected} /></TabsContent>

        <TabsContent value="pipeline" className="space-y-4">
          <CrmPipelineTab user={user} seller={viewAsVendedor || responsibleFilter} search={search} stages={STAGES} onEdit={openEditor} onDelete={handleDelete} onQuote={setCreateQuoteOpp} onCreateStage={() => setColumnDialogOpen(true)} onDeleteStage={handleDeleteStage} />
        </TabsContent>

        <TabsContent value="tarefas">
          {loading ? <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
            : <TarefasTab tasks={tasks} setTasks={setTasks} viewAsVendedor={viewAsVendedor} isMaster={isMaster} opps={opps} user={user} search={search} responsibleFilter={responsibleFilter} />}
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
          <ConciliacaoTab viewAsVendedor={viewAsVendedor} />
        </TabsContent>
      </Tabs>


      <CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={(o) => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} />
      <BoardColumnDialog open={columnDialogOpen} onOpenChange={setColumnDialogOpen} onCreate={handleCreateStage} />
    </div>
  );
}