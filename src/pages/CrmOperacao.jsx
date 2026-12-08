import { useState, useEffect, useMemo } from "react";
import { useOutletContext, useSearchParams, Link } from "react-router-dom";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import CrmPillTabs from "@/components/crm/pulso/CrmPillTabs";
import VisaoGeralTab from "@/components/crm/pulso/VisaoGeralTab";
import FunilComercialTab from "@/components/crm/pulso/FunilComercialTab";
import ProspectsTab from "@/components/crm/pulso/ProspectsTab";
import AgendaEquipeTab, { startOfWeek } from "@/components/crm/pulso/AgendaEquipeTab";
import RevisaoEquipeTab from "@/components/crm/pulso/RevisaoEquipeTab";
import GuiaPlanoTab from "@/components/crm/pulso/GuiaPlanoTab";
import FichaProspect from "@/components/crm/pulso/FichaProspect";
import CrmGuidedForm from "@/components/crm/CrmGuidedForm";
import CrmQuickFilters from "@/components/crm/CrmQuickFilters";
import AtendimentoDialog from "@/components/crm/AtendimentoDialog";
import ResultadoAtendimentoDialog from "@/components/crm/ResultadoAtendimentoDialog";
import CreateQuoteFromOpportunityDialog from "@/components/crm/CreateQuoteFromOpportunityDialog";
import crmGuidedSave from "@/lib/crmGuidedSave";
import useCrmPipelineSummary from "@/hooks/useCrmPipelineSummary";
import { crmScope, combineCrmQuery, terminalStages } from "@/lib/crmWorkspace";
import { Plus, CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";
import { coalesce } from "@/lib/coalesce";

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
  const [weekRef, setWeekRef] = useState(() => startOfWeek(new Date()));
  const [atendimentoOpp, setAtendimentoOpp] = useState(null);
  const [atendimentoOpen, setAtendimentoOpen] = useState(false);
  const [resultadoTask, setResultadoTask] = useState(null);
  const [resultadoOpen, setResultadoOpen] = useState(false);
  // Abas acessíveis por link direto (ex.: "Ver agenda" na tela inicial).
  const [tab, setTab] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    const allowed = ["visao-geral", "agenda", "revisao", "funil", "prospects", "guia"];
    return requested && allowed.includes(requested) ? requested : "visao-geral";
  });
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
      promises.push(
        canViewAll
          ? base44.functions.invoke("listAllUsersBasic", {})
          : base44.functions.invoke("listUsersByRole", { role: "vendedor" })
      );
      const [data, tasksData, usersRes] = await Promise.all(promises);
      setOpps(data);
      setTasks(tasksData);
      const users = usersRes?.data?.users;
      if (users) {
        // Vendedor e revenda também agendam e precisam escolher o responsável:
        // carrega os vendedores atribuíveis e garante o próprio usuário na lista.
        const list = canViewAll ? users.filter((u) => u.role === "vendedor") : users;
        const self =
          user?.email && !list.some((u) => u.email === user.email)
            ? [{ email: user.email, full_name: user.full_name, display_name: user.display_name, nickname: user.nickname, reseller_id: user.reseller_id }]
            : [];
        setVendedores([...list, ...self]);
      }
    } catch (err) {
      console.error("Erro ao carregar CRM:", err);
      toast({ title: "Erro ao carregar o CRM", description: `Não foi possível carregar os dados. ${err?.message || ""} Tente recarregar a página.`, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    // Agrupa eventos realtime: cada contato salvo atualiza a oportunidade e
    // antes disparava um refetch de 200 oportunidades + 300 tarefas por evento.
    const reload = coalesce(load, 1500);
    const unsub = base44.entities.CRMOpportunity.subscribe((ev) => { if (ev && ev.type) reload(); });
    return () => {
      if (unsub && typeof unsub === "function") unsub();
      reload.cancel();
    };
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

  const handleSave = async (form, isContactOnlyArg, isDraft = false) => {
    const owner = vendedorOptions.find((v) => v.email === viewAsVendedor);
    const saved = await crmGuidedSave(form, editing, user, owner, isContactOnlyArg, isDraft);
    await Promise.all(['crm-records', 'crm-count', 'crm-dashboard', 'crm-pipeline-summary'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    setModalOpen(false); setContactOnly(false); setEditing(null); setSelected(saved); setFichaOpen(true);
    load();
    toast({ title: isContactOnlyArg ? 'Contato registrado' : 'Oportunidade salva' });
  };

  const openAgenda = () => { setAtendimentoOpp(null); setAtendimentoOpen(true); };
  const openAgendarFor = (opp) => { setAtendimentoOpp(opp); setAtendimentoOpen(true); };
  const openResultado = (task) => { setResultadoTask(task); setResultadoOpen(true); };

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
        {(tab === "visao-geral" || tab === "agenda" || tab === "revisao") && (
          <CrmQuickFilters search={search} setSearch={setSearch} responsibleFilter={viewAsVendedor} setResponsibleFilter={(v) => setViewAsVendedor(v)} vendedorOptions={vendedorOptions} isMaster={canViewAll} />
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <>
          {tab === "visao-geral" && <VisaoGeralTab opps={scopedOpps} tasks={scopedTasks} prospectsCount={prospectsCount.data ?? undefined} onOpen={openFicha} onNewProspect={() => openEditor(null)} onAgendar={openAgenda} onTab={setTab} onEditTask={openResultado} onReload={load} />}
          {tab === "funil" && <FunilComercialTab opps={scopedOpps} onOpen={openFicha} onBackToOverview={() => setTab("visao-geral")} />}
          {tab === "prospects" && <ProspectsTab user={user} opps={opps} seller={seller} vendedorOptions={vendedorOptions} onViewAsVendedor={setViewAsVendedor} isMaster={canViewAll} onOpen={openFicha} onQuote={setCreateQuoteOpp} onAgendar={openAgendarFor} onContact={openContact} onStageSaved={load} onBackToOverview={() => setTab("visao-geral")} />}
          {tab === "agenda" && <AgendaEquipeTab tasks={tasks} opps={opps} weekRef={weekRef} setWeekRef={setWeekRef} seller={seller} vendedorOptions={vendedorOptions} onOpenTask={openResultado} onOpenOpp={openFicha} onAgendar={openAgenda} />}
          {tab === "revisao" && <RevisaoEquipeTab opps={opps} tasks={tasks} weekRef={weekRef} setWeekRef={setWeekRef} seller={seller} vendedorOptions={vendedorOptions} onBackToOverview={() => setTab("visao-geral")} />}
          {tab === "guia" && <GuiaPlanoTab onBackToOverview={() => setTab("visao-geral")} />}
        </>
      )}

      <FichaProspect opp={selected} open={fichaOpen} onOpenChange={(o) => { setFichaOpen(o); if (!o) { setSelected(null); setParams({}); } }} onEdit={openEditor} onQuote={setCreateQuoteOpp} onAgendar={openAgendarFor} onRefresh={reloadSelected} onReload={load} />
      <AtendimentoDialog open={atendimentoOpen} onOpenChange={setAtendimentoOpen} opp={atendimentoOpp} user={user} vendedorOptions={vendedorOptions} defaultAssigneeEmail={viewAsVendedor || user?.email} onSaved={load} />
      <ResultadoAtendimentoDialog open={resultadoOpen} onOpenChange={setResultadoOpen} task={resultadoTask} onSaved={load} />
      <CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={(o) => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} />
    </div>
  );
}