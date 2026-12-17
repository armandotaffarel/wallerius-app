import { useEffect, useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { getPolicyRecord } from "@/lib/policyRecord";
import { buildSummary, generateSchedule, originalCommission } from "@/lib/postEmission";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Plus, Ban, Undo2, RefreshCw, DollarSign, FilePlus2, FileMinus2 } from "lucide-react";
import MovementDialog from "@/components/postemission/MovementDialog";
import CommissionEntryDialog from "@/components/postemission/CommissionEntryDialog";
import ApoliceSummaryTab from "@/components/postemission/ApoliceSummaryTab";
import ApoliceDadosTab from "@/components/postemission/ApoliceDadosTab";
import ApoliceParcelasTab from "@/components/postemission/ApoliceParcelasTab";
import ApoliceComissoesTab from "@/components/postemission/ApoliceComissoesTab";
import ApoliceMovementsTab from "@/components/postemission/ApoliceMovementsTab";
import ApoliceRepassesTab from "@/components/postemission/ApoliceRepassesTab";
import ApoliceHistoryTab from "@/components/postemission/ApoliceHistoryTab";

const EDIT_ROLES = ["master", "backoffice"];

export default function ApoliceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, userRole } = useOutletContext();
  const canEdit = EDIT_ROLES.includes(userRole);
  // Operadores (backoffice) mexem somente em cancelamentos; demais movimentações (endosso,
  // reativação, estorno, comissão, agenda) ficam restritas a master/admin.
  const isMaster = ["master", "admin"].includes(userRole);

  const [policy, setPolicy] = useState(null);
  const [originQuote, setOriginQuote] = useState(null);
  const [movements, setMovements] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [conciliations, setConciliations] = useState([]);
  const [passThroughs, setPassThroughs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(null); // {kind:'movement',type} | {kind:'entry'} | null

  const load = async () => {
    setLoading(true);
    const [p, mv, sc, cc, pt, al] = await Promise.all([
      getPolicyRecord(id),
      base44.entities.PolicyMovement.filter({ policy_id: id }),
      base44.entities.PolicyCommissionSchedule.filter({ policy_id: id }),
      base44.entities.CommissionConciliation.filter({ policy_id: id }),
      base44.entities.PassThroughPayment.filter({ policy_id: id }),
      base44.entities.AuditLog.filter({ entity_type: "policy" })
        .then((l) => l.filter((a) => a.entity_id === id))
    ].map((p2) => p2.catch(() => [])));
    setPolicy(p);
    setMovements(mv || []);
    setSchedule(sc || []);
    setConciliations(cc || []);
    setPassThroughs(pt || []);
    setAuditLogs(al || []);
    if (p?.process_number) {
      base44.entities.Quote.filter({ process_number: p.process_number, status: "negocio_efetivado" }).then((q) => setOriginQuote(q[0] || null)).catch(() => setOriginQuote(null));
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const generateAgenda = async () => {
    if (!policy) return;
    const installments = originQuote?.installments_count || 1;
    const totalComm = originalCommission(policy);
    const start = policy.start_date || originQuote?.closing_coverage_start || new Date().toISOString().slice(0, 10);
    const pars = generateSchedule({ totalCommission: totalComm, installments, startDate: start, dueDay: 5 });
    // Limpa agenda anterior (somente previsa, sem lançamentos conciliados) e cria nova.
    await base44.entities.PolicyCommissionSchedule.deleteMany({ policy_id: policy.id, status: { $in: ["prevista", "a_vencer"] } }).catch(() => {});
    await base44.entities.PolicyCommissionSchedule.bulkCreate(pars.map((p) => ({
      policy_id: policy.id, policy_number: policy.policy_number || "", installment_number: p.installment_number,
      due_date: p.due_date, expected_value: p.expected_value, received_value: 0, competence: p.competence,
      status: p.status, client_name: policy.client_name || "", insurer: policy.insurer || "",
      salesperson_email: policy.salesperson_email || "", salesperson_name: policy.salesperson_name || "",
      reseller_id: policy.reseller_id || ""
    })));
    load();
  };

  const approveEntry = async (c) => {
    await base44.entities.CommissionConciliation.update(c.id, { status: "aprovado", approved: true, approved_by_email: user?.email, approved_at: new Date().toISOString() });
    load();
  };
  const rejectEntry = async (c) => {
    await base44.entities.CommissionConciliation.update(c.id, { status: "rejeitado" });
    load();
  };
  const editParcelaStatus = async (p) => {
    const opts = ["prevista", "a_vencer", "vencida", "parcialmente_recebida", "recebida", "cancelada", "estornada"];
    const v = prompt(`Status da parcela ${p.installment_number}:`, p.status);
    if (v && opts.includes(v)) { await base44.entities.PolicyCommissionSchedule.update(p.id, { status: v }); load(); }
  };

  if (loading || !policy) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;

  const summary = buildSummary(policy, movements, schedule, conciliations, passThroughs);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/gestao-apolices")}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <h1 className="text-xl font-heading font-bold text-foreground">Apólice {policy.policy_number || "(sem nº)"}</h1>
            <p className="text-xs text-muted-foreground">{policy.client_name} · {policy.insurer} · {policy.insurance_line}</p>
          </div>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary uppercase">{summary.status_apolice}</span>
      </div>

      {canEdit && (
        <div className="flex flex-wrap gap-2 bg-muted/20 border border-border rounded-xl p-3">
          {isMaster && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "movement", type: "endosso_aumento" })}><Plus className="h-3.5 w-3.5" />Endosso</Button>}
          {isMaster && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "movement", type: "endosso_restituicao" })}><FileMinus2 className="h-3.5 w-3.5" />Restituição</Button>}
          <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "movement", type: "cancelamento_solicitado" })}><Ban className="h-3.5 w-3.5" />Cancelamento</Button>
          <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "movement", type: "cancelamento_inadimplencia" })}>Inadimplência</Button>
          {isMaster && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "movement", type: "reativacao" })}><RefreshCw className="h-3.5 w-3.5" />Reativação</Button>}
          {isMaster && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "movement", type: "estorno" })}><Undo2 className="h-3.5 w-3.5" />Estorno</Button>}
          {isMaster && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "entry" })}><DollarSign className="h-3.5 w-3.5" />Comissão recebida</Button>}
          {isMaster && <Button size="sm" variant="outline" onClick={generateAgenda}><FilePlus2 className="h-3.5 w-3.5" />Gerar agenda</Button>}
        </div>
      )}

      <Tabs defaultValue="resumo">
        <TabsList>
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
          <TabsTrigger value="dados">Dados</TabsTrigger>
          {isMaster && <TabsTrigger value="parcelas">Parcelas</TabsTrigger>}
          {isMaster && <TabsTrigger value="comissoes">Comissões</TabsTrigger>}
          <TabsTrigger value="movimentacoes">Endossos e Cancelamentos</TabsTrigger>
          {isMaster && <TabsTrigger value="repasses">Repasses</TabsTrigger>}
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="resumo" className="pt-4"><ApoliceSummaryTab summary={summary} policy={policy} canSeeCommission={isMaster} /></TabsContent>
        <TabsContent value="dados" className="pt-4"><ApoliceDadosTab policy={policy} originQuote={originQuote} /></TabsContent>
        {isMaster && (
          <TabsContent value="parcelas" className="pt-4"><ApoliceParcelasTab schedule={schedule} canEdit={canEdit} onEditStatus={editParcelaStatus} /></TabsContent>
        )}
        {isMaster && (
          <TabsContent value="comissoes" className="pt-4"><ApoliceComissoesTab conciliations={conciliations} canEdit={canEdit} onApprove={approveEntry} onReject={rejectEntry} onNewEntry={() => setDialog({ kind: "entry" })} /></TabsContent>
        )}
        <TabsContent value="movimentacoes" className="pt-4"><ApoliceMovementsTab movements={movements} canEdit={isMaster} canSeeCommission={isMaster} onNewMovement={() => setDialog({ kind: "movement", type: "endosso_aumento" })} /></TabsContent>
        {isMaster && (
          <TabsContent value="repasses" className="pt-4"><ApoliceRepassesTab passThroughs={passThroughs} policy={policy} user={user} summary={summary} canEdit={canEdit} onSave={load} /></TabsContent>
        )}
        <TabsContent value="historico" className="pt-4"><ApoliceHistoryTab auditLogs={auditLogs} timeline={[]} /></TabsContent>
      </Tabs>

      {dialog?.kind === "movement" && (
        <MovementDialog open onOpenChange={(v) => { if (!v) setDialog(null); }} policy={policy} user={user} type={dialog.type} onSaved={load} />
      )}
      {dialog?.kind === "entry" && (
        <CommissionEntryDialog open onOpenChange={(v) => { if (!v) setDialog(null); }} policy={policy} user={user} onSaved={load} />
      )}
    </div>
  );
}