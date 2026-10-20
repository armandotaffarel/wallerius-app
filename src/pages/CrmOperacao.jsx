import { useState, useEffect, useMemo } from "react";
import { useOutletContext, useSearchParams, Link } from "react-router-dom";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import CrmPillTabs from "@/components/crm/pulso/CrmPillTabs";
import VisaoGeralTab from "@/components/crm/pulso/VisaoGeralTab";
import FunilComercialTab from "@/components/crm/pulso/FunilComercialTab";
import ProspectsTab from "@/components/crm/pulso/ProspectsTab";
import AgendaVisitasTab from "@/components/crm/pulso/AgendaVisitasTab";
import MinhaRotaTab from "@/components/crm/pulso/MinhaRotaTab";
import RevisaoSemanalTab from "@/components/crm/pulso/RevisaoSemanalTab";
import GuiaPlanoTab from "@/components/crm/pulso/GuiaPlanoTab";
import FichaProspect from "@/components/crm/pulso/FichaProspect";
import CrmGuidedForm from "@/components/crm/CrmGuidedForm";
import CrmQuickFilters from "@/components/crm/CrmQuickFilters";
import TaskModal from "@/components/tasks/TaskModal";
import CreateQuoteFromOpportunityDialog from "@/components/crm/CreateQuoteFromOpportunityDialog";
import crmGuidedSave from "@/lib/crmGuidedSave";
import useCrmPipelineSummary from "@/hooks/useCrmPipelineSummary";
import { crmScope, combineCrmQuery, terminalStages } from "@/lib/crmWorkspace";
import { Plus, CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";

// CRM — Operação Comercial. Fluxo guiado em abas (Visão geral, Funil, Prospects,
// Agenda, Rota, Revisão, Guia), com Ficha do Prospect em slide-over. Reaproveita
// entidades, permissões e dados reais; nada é copiado ou duplicado.
export default function CrmOperacao() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [opps, setOpps] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewAsVendedor, setViewAsVendedor] = useState(user?.role === "vendedor" ? user?.email : null);
  const [vendedores, setVendedores] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [contactOnly, setContactOnly] = useState(false);
  const [selected, setSelected] = useState(null);
  const [fichaOpen, setFichaOpen] = useState(false);
  const [createQuoteOpp, setCreateQuoteOpp] = useState(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskEditing, setTaskEditing] = useState(null);
  const [tab, setTab] = useState("visao-geral");
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();

  useEffect(() => {
    const id = params.get("opportunity");
    if (id) base44.entities.CRMOpportunity.get(id).then((o) => { setSelected(o); setFichaOpen(true); }).catch(() => {});
  }, [params]);

  const openContact = (opp) => { setEditing(opp); setContactOnly(true); setModalOpen(true); };
  const openEditor = (opp) => { setEditing(opp); setContactOnly(false); setModalOpen(true); };
  const openFicha = (opp) => { setSelected(opp); setFichaOpen(true); };
  const reloadSelected = async (id) => { try { const fresh = await base44.entities.CRMOpportunity.get(id); setSelected(fresh); } catch (_e) {} };

  const canViewAll = user?.role === "master" || user?.role === "backoffice";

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
      if (users) setVendedores(users.filter((u) => u.role === "vendedor"));
    } catch (err) {
      console.error("Erro ao carregar CRM:", err);
      toast({ title: "Erro ao carregar o CRM", description: `Não foi possível carregar os dados. ${err?.message || ""} Tente recarregar a página.`, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    const unsub = base44.entities.CRMOpportunity.subscribe((ev) => { if (ev && ev.type) load(); });
    return () => unsub && typeof unsub === "function" && unsub();
  }, []);

  const vendedorOptions = useMemo(
    () => vendedores.map((v) => ({ email: v.email, label: v.nickname || v.display_name || v.full_name || v.email, reseller_id: v.reseller_id })).sort((a, b) => a.label.localeCompare(b.label)),
    [vendedores]
  );
  const vendedorLabel = useMemo(() => {
    const v = vendedores.find((x) => x.email === viewAsVendedor);
    return v ? (v.nickname || v.display_name || v.full_name || v.email) : viewAsVendedor;
  }, [vendedores, viewAsVendedor]);

  const seller = viewAsVendedor;
  const scopedOpps = useMemo(
    () => opps.filter((o) =>
      (!seller || o.salesperson_email === seller) &&
      (!search.trim() || o.client_name?.toLowerCase().includes(search.toLowerCase()) || o.salesperson_name?.toLowerCase().includes(search.toLowerCase()) || o.property_name?.toLowerCase().includes(search.toLowerCase()))
    ),
    [opps, seller, search]
  );
  const scopedTasks = useMemo(() => tasks.filter((t) => !seller || t.assignee_email === seller), [tasks, seller]);
  const scopeQuery = useMemo(() => crmScope(user, seller, search), [user, seller, search]);
  useCrmPipelineSummary(scopeQuery);

  // Contagem de prospects ATIVOS no escopo do vendedor, direto do servidor.
  // Evita divergência com o rodapé da tabela, que também usa count() no servidor,
  // enquanto o array `opps` em memória é truncado em 200 registros globais.
  const activeBaseQuery = useMemo(
    () => combineCrmQuery(crmScope(user, seller, ""), { stage: { $nin: terminalStages } }),
    [user, seller]
  );
  const prospectsCount = useQuery({
    queryKey: ["crm-prospects-count", activeBaseQuery],
    queryFn: () => base44.entities.CRMOpportunity.count(activeBaseQuery),
  });

  const handleSave = async (form, isContactOnlyArg) => {
    const owner = vendedorOptions.find((v) => v.email === viewAsVendedor);
    const saved = await crmGuidedSave(form, editing, user, owner, isContactOnlyArg);
    await Promise.all(['crm-records', 'crm-count', 'crm-dashboard', 'crm-pipeline-summary'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    setModalOpen(false); setContactOnly(false); setEditing(null); setSelected(saved); setFichaOpen(true);
    load();
    toast({ title: isContactOnlyArg ? 'Contato registrado' : 'Oportunidade salva' });
  };

  const openAgenda = () => { setTaskEditing(null); setTaskModalOpen(true); };
  const openEditTask = (task) => { setTaskEditing(task); setTaskModalOpen(true); };
  const openAgendarFor = (opp) => {
    setTaskEditing({
      title: `Visita/contato - ${opp.client_name}`,
      client_name: opp.client_name,
      client_id: opp.client_id,
      opportunity_id: opp.id,
      stage: "agenda",
      due_date: (opp.next_followup || "").slice(0, 10) || "",
    });
    setTaskModalOpen(true);
  };
  const saveTask = async (form) => {
    const assignee_email = viewAsVendedor || user.email;
    const v = vendedorOptions.find((x) => x.email === assignee_email);
    const payload = { ...form, assignee_email, assignee_name: v?.label || getUserDisplayName(user), reseller_id: v?.reseller_id || '' };
    try {
      if (taskEditing) await base44.entities.Task.update(taskEditing.id, payload);
      else await base44.entities.Task.create(payload);
      load();
      toast({ title: 'Compromisso salvo' });
    } catch (e) {
      toast({ title: 'Erro ao salvar compromisso', description: e?.message || '', variant: 'destructive' });
    }
  };

  if (modalOpen) return <CrmGuidedForm key={`${editing?.id || 'new'}-${contactOnly}`} opp={editing} contactOnly={contactOnly} ownerLabel={editing?.salesperson_name || vendedorLabel || getUserDisplayName(user)} onSave={handleSave} onCancel={() => { setModalOpen(false); setContactOnly(false); }} />;

  return (
    <div className="space-y-5 min-w-0">
      {/* Cabeçalho + abas */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-heading font-bold text-foreground">CRM Wallerius</h1>
            <p className="text-sm text-muted-foreground mt-1">Visitas, contatos, oportunidades e próximos passos em um fluxo guiado.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={openAgenda}><CalendarPlus className="h-4 w-4 mr-2" /> Agendar visita</Button>
            <Button onClick={() => openEditor(null)} className="bg-primary text-primary-foreground"><Plus className="h-4 w-4 mr-2" /> Nova oportunidade</Button>
          </div>
        </div>
        <CrmPillTabs active={tab} onChange={setTab} />
        {tab === "visao-geral" && (
          <CrmQuickFilters search={search} setSearch={setSearch} responsibleFilter={viewAsVendedor} setResponsibleFilter={(v) => setViewAsVendedor(v)} vendedorOptions={vendedorOptions} isMaster={canViewAll} />
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <>
          {tab === "visao-geral" && <VisaoGeralTab opps={scopedOpps} tasks={scopedTasks} prospectsCount={prospectsCount.data ?? undefined} onOpen={openFicha} onNewProspect={() => openEditor(null)} onAgendar={openAgenda} onTab={setTab} onEditTask={openEditTask} onReload={load} />}
          {tab === "funil" && <FunilComercialTab opps={scopedOpps} onOpen={openFicha} onBackToOverview={() => setTab("visao-geral")} />}
          {tab === "prospects" && <ProspectsTab user={user} seller={seller} search={search} onOpen={openFicha} onQuote={setCreateQuoteOpp} onAgendar={openAgendarFor} onBackToOverview={() => setTab("visao-geral")} />}
          {tab === "agenda" && <AgendaVisitasTab tasks={scopedTasks} onAgendar={openAgenda} onBackToOverview={() => setTab("visao-geral")} onReload={load} onEditTask={openEditTask} />}
          {tab === "rota" && <MinhaRotaTab tasks={scopedTasks} onAgendar={openAgenda} onBackToOverview={() => setTab("visao-geral")} />}
          {tab === "revisao" && <RevisaoSemanalTab opps={scopedOpps} tasks={scopedTasks} onBackToOverview={() => setTab("visao-geral")} />}
          {tab === "guia" && <GuiaPlanoTab onBackToOverview={() => setTab("visao-geral")} />}
        </>
      )}

      <FichaProspect opp={selected} open={fichaOpen} onOpenChange={(o) => { setFichaOpen(o); if (!o) { setSelected(null); setParams({}); } }} onEdit={openEditor} onQuote={setCreateQuoteOpp} onRefresh={reloadSelected} onArchive={(o) => toast({ title: "Arquivar prospect", description: "O arquivamento lógico será disponibilizado separadamente." })} />
      <TaskModal open={taskModalOpen} onOpenChange={setTaskModalOpen} task={taskEditing} onSave={saveTask} user={user} />
      <CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={(o) => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} />
    </div>
  );
}