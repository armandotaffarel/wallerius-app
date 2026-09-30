import { useState, useEffect, useMemo } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { useQueryClient } from '@tanstack/react-query';
import CrmRecordsTable from '@/components/crm/CrmRecordsTable';
import CrmAgendaTab from '@/components/crm/CrmAgendaTab';
import CrmExpiryTab from '@/components/crm/CrmExpiryTab';
import CrmGuidedForm from '@/components/crm/CrmGuidedForm';
import CrmOpportunityDetail from '@/components/crm/CrmOpportunityDetail';
import crmGuidedSave from '@/lib/crmGuidedSave';
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";
import TarefasTab from "@/components/crm/TarefasTab";
import DesempenhoTab from "@/components/crm/DesempenhoTab";
import ConciliacaoTab from "@/components/crm/ConciliacaoTab";
import AlertasTab from "@/components/central/AlertasTab";
import ExclusionLogPanel from "@/components/tools/ExclusionLogPanel";
import CrmTabBar from "@/components/crm/CrmTabBar";
import CrmQuickFilters from "@/components/crm/CrmQuickFilters";
import CreateQuoteFromOpportunityDialog from "@/components/crm/CreateQuoteFromOpportunityDialog";

export default function CRM() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [opps, setOpps] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [responsibleFilter, setResponsibleFilter] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  // "Ver como vendedor": master seleciona um vendedor para ver o CRM do seu ponto
  // de vista (filtra oportunidades, atividades e desempenho). Vendedores só veem o
  // próprio — viewAsVendedor travado no próprio e-mail.
  const [viewAsVendedor, setViewAsVendedor] = useState(user?.role === "vendedor" ? user?.email : null);
  const [vendedores, setVendedores] = useState([]);
  const [createQuoteOpp, setCreateQuoteOpp] = useState(null);
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(['agenda','tarefas','avisos','vencimentos'].includes(params.get('tab')) ? params.get('tab') : 'registros');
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
  // Recarrega a oportunidade aberta no processo (atualiza histórico/contatos após registro).
  const reloadSelected = async (id) => { try { const fresh = await base44.entities.CRMOpportunity.get(id); setSelected(fresh); } catch (_e) {} };

  const isMaster = user?.role === "master";
  // Operador (backoffice) enxerga o CRM de TODOS os vendedores — mesmo escopo
  // visual do master (seletor "Ver como vendedor" + filtros), mas sem as ações
  // administrativas exclusivas do master (Exclusões, Dashboard link, etc.).
  const canViewAll = isMaster || user?.role === "backoffice";

  const load = async () => {
    setLoading(true);
    try {
      const promises = [
        base44.entities.CRMOpportunity.list("-updated_date", 200),
        base44.entities.Task.list("-updated_date", 300),
      ];
      if (canViewAll) promises.push(base44.functions.invoke("listAllUsersBasic", {}));
      const [data, tasksData, usersRes] = await Promise.all(promises);
      setOpps(data);
      setTasks(tasksData);
      const users = usersRes?.data?.users;
      if (users) {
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

  const term = search.trim().toLowerCase();
  const filtered = opps.filter(o =>
    (!term || o.client_name?.toLowerCase().includes(term) || o.salesperson_name?.toLowerCase().includes(term) || o.property_name?.toLowerCase().includes(term)) &&
    (!viewAsVendedor || o.salesperson_email === viewAsVendedor) &&
    (!responsibleFilter || o.salesperson_email === responsibleFilter)
  );

  const vendedorOptions = useMemo(() =>
    vendedores
      .map(v => ({ email: v.email, label: v.nickname || v.display_name || v.full_name || v.email, reseller_id: v.reseller_id }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    [vendedores]);

  const vendedorLabel = useMemo(() => {
    const v = vendedores.find(x => x.email === viewAsVendedor);
    return v ? (v.nickname || v.display_name || v.full_name || v.email) : viewAsVendedor;
  }, [vendedores, viewAsVendedor]);

  const handleSave = async (form, isContactOnly) => {
    const owner = vendedorOptions.find(v => v.email === viewAsVendedor);
    const saved = await crmGuidedSave(form, editing, user, owner, isContactOnly);
    await Promise.all(['crm-records','crm-count','crm-dashboard'].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
    setModalOpen(false); setContactOnly(false); setEditing(null); setSelected(saved);
    load();
    toast({ title: isContactOnly ? 'Contato registrado' : 'Oportunidade salva' });
  };

  const isVendedorView = !!viewAsVendedor;
  const subtitleMap = {
    registros: 'Tudo visível: contatos, etapa do funil, situação e históricos no mesmo lugar. A gestão da equipe fica no Dashboard.',
    agenda: 'Organize retornos combinados, iniciativas próprias e novas tentativas.',
    vencimentos: 'Acompanhe os vencimentos informados nas oportunidades do CRM.',
    visao: isVendedorView
      ? "Você está vendo exatamente o que o vendedor vê dentro do CRM."
      : "Uma única tela para acompanhar vendedor, cliente, documentos, cotação e próxima ação.",
    tarefas: "Gestão de tarefas — acompanhe pendências, prazos e conciliação de registros vinculados ao CRM.",
    avisos: "Centralize perguntas, cobranças, confirmações e respostas vinculadas às oportunidades.",
    desempenho: "Compare execução, conversão, qualidade do acompanhamento e resultado comercial.",
    conciliacao: "Diagnóstico de vínculo entre o CRM e as cotações.",
  };
  const subtitle = subtitleMap[activeTab] || subtitleMap.visao;

  if (modalOpen) return <CrmGuidedForm key={`${editing?.id || 'new'}-${contactOnly}`} opp={editing} contactOnly={contactOnly} ownerLabel={editing?.salesperson_name || vendedorLabel || getUserDisplayName(user)} onSave={handleSave} onCancel={() => { setModalOpen(false); setContactOnly(false); }} />;
  if (selected) return <><CrmOpportunityDetail opp={selected} onBack={backToRecords} onEdit={openEditor} onContact={openContact} onQuote={setCreateQuoteOpp} onRefresh={() => reloadSelected(selected.id)} /><CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={o => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} /></>;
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
        setResponsibleFilter={(value) => { setResponsibleFilter(value); if (canViewAll) setViewAsVendedor(null); }}
        vendedorOptions={vendedorOptions}
        isMaster={canViewAll}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <CrmTabBar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isMaster={isMaster}
          canViewAll={canViewAll}
          viewAsVendedor={viewAsVendedor}
          setViewAsVendedor={(value) => { setViewAsVendedor(value); setResponsibleFilter(null); }}
          vendedorOptions={vendedorOptions}
        />

        <TabsContent value="registros"><CrmRecordsTable user={user} seller={viewAsVendedor || responsibleFilter} search={search} onOpen={setSelected} onQuote={setCreateQuoteOpp} /></TabsContent>
        <TabsContent value="agenda"><CrmAgendaTab user={user} seller={viewAsVendedor || responsibleFilter} search={search} onOpen={setSelected} onContact={openContact} /></TabsContent>
        <TabsContent value="vencimentos"><CrmExpiryTab user={user} seller={viewAsVendedor || responsibleFilter} search={search} onOpen={setSelected} /></TabsContent>

        <TabsContent value="tarefas">
          {loading ? <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
            : <TarefasTab tasks={tasks} setTasks={setTasks} viewAsVendedor={viewAsVendedor} isMaster={canViewAll} opps={opps} user={user} search={search} responsibleFilter={responsibleFilter} />}
        </TabsContent>

        <TabsContent value="avisos">
          {loading ? <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
            : <AlertasTab base={{ opportunities: filtered, tasks: tasks.filter(t => t.opportunity_id), quotes: [], clients: [] }} vendedores={canViewAll && !viewAsVendedor ? vendedores : []} isVendedor={!canViewAll} isMaster={isMaster} user={user} scopeEmail={viewAsVendedor || (canViewAll ? null : user?.email)} />}
        </TabsContent>

        <TabsContent value="desempenho">
          {loading ? <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
            : <DesempenhoTab opps={opps} tasks={tasks} viewAsVendedor={viewAsVendedor} isMaster={canViewAll} vendedorLabel={vendedorLabel} />}
        </TabsContent>

        <TabsContent value="conciliacao">
          <ConciliacaoTab viewAsVendedor={viewAsVendedor} />
        </TabsContent>

        {isMaster && (
          <TabsContent value="exclusoes">
            <ExclusionLogPanel />
          </TabsContent>
        )}
      </Tabs>

      <CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={(o) => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} />
    </div>
  );
}