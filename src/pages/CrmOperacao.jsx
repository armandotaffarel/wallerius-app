import { useState, useEffect, useMemo } from "react";
import { useOutletContext, useSearchParams, Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import CrmRecordsTable from "@/components/crm/CrmRecordsTable";
import CrmAgendaTab from "@/components/crm/CrmAgendaTab";
import CrmGuidedForm from "@/components/crm/CrmGuidedForm";
import CrmOpportunityDetail from "@/components/crm/CrmOpportunityDetail";
import CrmQuickFilters from "@/components/crm/CrmQuickFilters";
import CrmVisitsSummary from "@/components/crm/CrmVisitsSummary";
import CrmFunnelStrip from "@/components/crm/CrmFunnelStrip";
import CrmRotaDia from "@/components/crm/CrmRotaDia";
import CrmCollapsible from "@/components/crm/CrmCollapsible";
import TarefasTab from "@/components/crm/TarefasTab";
import DesempenhoTab from "@/components/crm/DesempenhoTab";
import ConciliacaoTab from "@/components/crm/ConciliacaoTab";
import AlertasTab from "@/components/central/AlertasTab";
import ExclusionLogPanel from "@/components/tools/ExclusionLogPanel";
import TaskModal from "@/components/tasks/TaskModal";
import CreateQuoteFromOpportunityDialog from "@/components/crm/CreateQuoteFromOpportunityDialog";
import crmGuidedSave from "@/lib/crmGuidedSave";
import useCrmPipelineSummary from "@/hooks/useCrmPipelineSummary";
import { crmScope } from "@/lib/crmWorkspace";
import {
  Plus, CalendarPlus, ClipboardList, Bell, BarChart3, Link2,
  Trash2, BookOpen, SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";

// CRM — Operação Comercial (página única). Evolui a aba "CRM / Pipeline" para
// uma central comercial visual em uma única rolagem, reaproveitando entidades,
// componentes, permissões e dados reais já existentes. Fichas, edição e
// agendamento seguem em modal/drawer, preservando filtros e contexto.
export default function CrmOperacao() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [opps, setOpps] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  // Escopo de vendedor: master/operador escolhem; vendedor fica travado no próprio e-mail.
  const [viewAsVendedor, setViewAsVendedor] = useState(user?.role === "vendedor" ? user?.email : null);
  const [vendedores, setVendedores] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [contactOnly, setContactOnly] = useState(false);
  const [selected, setSelected] = useState(null);
  const [detailError, setDetailError] = useState("");
  const [createQuoteOpp, setCreateQuoteOpp] = useState(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskEditing, setTaskEditing] = useState(null);
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();

  useEffect(() => {
    const id = params.get("opportunity");
    if (id) base44.entities.CRMOpportunity.get(id).then(setSelected).catch(() => setDetailError("Não foi possível abrir esta oportunidade."));
  }, [params]);

  const openContact = (opp) => { setEditing(opp); setContactOnly(true); setModalOpen(true); };
  const openEditor = (opp) => { setEditing(opp); setContactOnly(false); setModalOpen(true); };
  const backToRecords = () => { setSelected(null); setParams({}); };
  const reloadSelected = async (id) => { try { const fresh = await base44.entities.CRMOpportunity.get(id); setSelected(fresh); } catch (_e) {} };

  const isMaster = user?.role === "master";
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
  const summary = useCrmPipelineSummary(scopeQuery);

  const handleSave = async (form, isContactOnlyArg) => {
    const owner = vendedorOptions.find((v) => v.email === viewAsVendedor);
    const saved = await crmGuidedSave(form, editing, user, owner, isContactOnlyArg);
    await Promise.all(['crm-records', 'crm-count', 'crm-dashboard', 'crm-pipeline-summary'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    setModalOpen(false); setContactOnly(false); setEditing(null); setSelected(saved);
    load();
    toast({ title: isContactOnlyArg ? 'Contato registrado' : 'Oportunidade salva' });
  };

  const openAgenda = () => { setTaskEditing(null); setTaskModalOpen(true); };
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

  const scrollTo = (id) => () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  if (modalOpen) return <CrmGuidedForm key={`${editing?.id || 'new'}-${contactOnly}`} opp={editing} contactOnly={contactOnly} ownerLabel={editing?.salesperson_name || vendedorLabel || getUserDisplayName(user)} onSave={handleSave} onCancel={() => { setModalOpen(false); setContactOnly(false); }} />;
  if (selected) return <><CrmOpportunityDetail opp={selected} onBack={backToRecords} onEdit={openEditor} onContact={openContact} onQuote={setCreateQuoteOpp} onRefresh={() => reloadSelected(selected.id)} /><CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={(o) => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} /></>;

  return (
    <div className="space-y-5 min-w-0">
      {detailError && <p role="alert" className="text-sm text-destructive">{detailError}</p>}

      {/* A) Cabeçalho da operação */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">CRM — Operação Comercial</h1>
          <p className="text-sm text-muted-foreground mt-1">Visitas, contatos, oportunidades e próximos passos em uma única visão.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={openAgenda}><CalendarPlus className="h-4 w-4 mr-2" /> Agendar visita</Button>
          <Button onClick={() => openEditor(null)} className="bg-primary text-primary-foreground"><Plus className="h-4 w-4 mr-2" /> Nova oportunidade</Button>
        </div>
      </div>

      {/* B) Filtros globais */}
      <CrmQuickFilters
        search={search}
        setSearch={setSearch}
        responsibleFilter={viewAsVendedor}
        setResponsibleFilter={(v) => setViewAsVendedor(v)}
        vendedorOptions={vendedorOptions}
        isMaster={canViewAll}
      />

      {loading ? (
        <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <>
          {/* C) Resumo operacional — visitas e retornos (KPIs do pipeline vivem na lista central) */}
          <CrmVisitsSummary tasks={scopedTasks} opps={scopedOpps} />

          {/* E) Funil visual */}
          <CrmFunnelStrip rows={summary.data?.rows} loading={summary.isPending} onStageClick={scrollTo("crm-lista")} />

          {/* D) Agenda + próximas ações */}
          <CrmAgendaTab user={user} seller={seller} search={search} onOpen={setSelected} onContact={openContact} />

          {/* F) Lista central de clientes e oportunidades (KPIs do pipeline + filtros + tabela) */}
          <div id="crm-lista">
            <CrmRecordsTable user={user} seller={seller} search={search} onOpen={setSelected} onQuote={setCreateQuoteOpp} />
          </div>

          {/* G) Rota do dia */}
          <CrmRotaDia tasks={scopedTasks} />

          {/* H) Revisão semanal */}
          <CrmCollapsible title="Revisão semanal" description="Execução, gargalos e decisões da semana" icon={ClipboardList}>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>Acompanhe por semana e responsável. Registro estruturado para a reunião:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>O que avançou nesta semana.</li>
                <li>Três situações reais de contato/visita.</li>
                <li>Dificuldades e objeções encontradas.</li>
                <li>Bloqueios dependentes do operacional (RS).</li>
                <li>Oportunidades prioritárias e foco da próxima semana.</li>
                <li>Ações combinadas, responsáveis e prazos.</li>
              </ul>
              <p className="text-xs">A persistência da revisão semanal exige um registro dedicado — etapa a ser autorizada separadamente.</p>
            </div>
          </CrmCollapsible>

          {/* I) Guia de campo e plano de início */}
          <CrmCollapsible title="Guia de campo e plano de início" description="Roteiro de coleta e continuidade" icon={BookOpen}>
            <div className="space-y-4 text-sm text-muted-foreground">
              <div>
                <p className="font-medium text-foreground mb-1">Plano de início</p>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>CRM e canais de apoio testados.</li>
                  <li>Referência técnica do RS definida.</li>
                  <li>Primeiras 20 contas selecionadas.</li>
                  <li>Rotas preparadas e responsáveis confirmados.</li>
                  <li>Primeiras visitas revisadas com apoio.</li>
                  <li>Primeira coleta completa validada pelo operacional.</li>
                  <li>Primeiras propostas apresentadas com apoio.</li>
                  <li>Revisões dos dias 15 e 30.</li>
                </ol>
              </div>
              <div>
                <p className="font-medium text-foreground mb-1">Perguntas práticas de visita</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Quem decide ou participa da contratação?</li>
                  <li>Quais máquinas e veículos são essenciais à operação?</li>
                  <li>O que já possui seguro e quando vence?</li>
                  <li>Há aquisição recente ou bem sem seguro?</li>
                  <li>O que o cliente gostaria de melhorar no atendimento ou na proteção?</li>
                  <li>Qual item/apólice vamos analisar primeiro?</li>
                  <li>Quem enviará os dados e até quando?</li>
                  <li>Em qual data retornaremos?</li>
                </ul>
              </div>
              <p className="text-xs">Dúvidas de cobertura, aceitação e emissão devem ser encaminhadas ao técnico. Não insira promessas automáticas de proteção.</p>
            </div>
          </CrmCollapsible>

          {/* J) Preferências operacionais */}
          <CrmCollapsible title="Preferências operacionais" description="Metas e referências de apoio" icon={SlidersHorizontal}>
            <div className="flex flex-wrap gap-2 text-sm">
              <Link to="/goals" className="inline-flex items-center rounded-md border border-border bg-card px-3 py-2 hover:bg-muted/40">Metas e produção</Link>
              <Link to="/central-vendedores" className="inline-flex items-center rounded-md border border-border bg-card px-3 py-2 hover:bg-muted/40">Central de vendedores</Link>
            </div>
          </CrmCollapsible>

          {/* Visões operacionais complementares (recolhíveis — carregam ao expandir) */}
          <CrmCollapsible title="Tarefas e pendências" description="Gestão de tarefas vinculadas ao CRM" icon={ClipboardList}>
            <TarefasTab tasks={tasks} setTasks={setTasks} viewAsVendedor={viewAsVendedor} isMaster={canViewAll} opps={opps} user={user} search={search} responsibleFilter={viewAsVendedor} />
          </CrmCollapsible>
          <CrmCollapsible title="Avisos" description="Cobranças, confirmações e respostas" icon={Bell}>
            <AlertasTab base={{ opportunities: scopedOpps, tasks: tasks.filter((t) => t.opportunity_id), quotes: [], clients: [] }} vendedores={canViewAll && !viewAsVendedor ? vendedores : []} isVendedor={!canViewAll} isMaster={isMaster} user={user} scopeEmail={viewAsVendedor || (canViewAll ? null : user?.email)} />
          </CrmCollapsible>
          <CrmCollapsible title="Desempenho" description="Execução, conversão e resultado comercial" icon={BarChart3}>
            <DesempenhoTab opps={opps} tasks={tasks} viewAsVendedor={viewAsVendedor} isMaster={canViewAll} vendedorLabel={vendedorLabel} />
          </CrmCollapsible>
          <CrmCollapsible title="Conciliação CRM × Cotações" description="Diagnóstico de vínculos" icon={Link2}>
            <ConciliacaoTab viewAsVendedor={viewAsVendedor} />
          </CrmCollapsible>
          {isMaster && (
            <CrmCollapsible title="Exclusões" description="Trilha de exclusões lógicas" icon={Trash2}>
              <ExclusionLogPanel />
            </CrmCollapsible>
          )}
        </>
      )}

      <TaskModal open={taskModalOpen} onOpenChange={setTaskModalOpen} task={taskEditing} onSave={saveTask} user={user} />
      <CreateQuoteFromOpportunityDialog open={!!createQuoteOpp} onOpenChange={(o) => !o && setCreateQuoteOpp(null)} opp={createQuoteOpp} user={user} />
    </div>
  );
}