import { useState, useEffect, useCallback } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import ProcessHeader from "@/components/quoteprocess/ProcessHeader";
import TimelineList from "@/components/quoteprocess/TimelineList";
import CadastroForm from "@/components/quoteprocess/CadastroForm";
import RegistrationSummary from "@/components/quoteprocess/RegistrationSummary";
import ProposalsSection from "@/components/quoteprocess/ProposalsSection";
import PendencyPanel, { RequestPendencyDialog } from "@/components/quoteprocess/PendencyPanel";
import ClosingForm from "@/components/quoteprocess/ClosingForm";
import TransmissionPanel from "@/components/quoteprocess/TransmissionPanel";
import PrepostoAssignment from "@/components/quoteprocess/PrepostoAssignment";
import OperatorTransfer from "@/components/quoteprocess/OperatorTransfer";
import QuoteInteractionsPanel from "@/components/quoteprocess/QuoteInteractionsPanel";
import QuoteAuditLogPanel from "@/components/quoteprocess/QuoteAuditLogPanel";
import PresentationsTab from "@/components/quoteprocess/presentation/PresentationsTab";
import ClosingRegistrationDialog from "@/components/quoteprocess/ClosingRegistrationDialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CheckCircle2 } from "lucide-react";

export default function QuoteProcess() {
  const { user, userRole } = useOutletContext();
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const id = urlParams.get("id");

  const [quote, setQuote] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [pendency, setPendency] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendencyDialogOpen, setPendencyDialogOpen] = useState(false);
  const [closingDialogOpen, setClosingDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const isMaster = userRole === "master";
  const isOperator = userRole === "backoffice" || isMaster;

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setNotFound(false);
    try {
      const [q, props, tl, pend] = await Promise.all([
        base44.entities.Quote.get(id),
        base44.entities.Proposal.filter({ quote_id: id }, "-created_date"),
        base44.entities.QuoteTimeline.filter({ quote_id: id }, "-created_date"),
        base44.entities.QuotePendency.filter({ quote_id: id, status: "aberta" }, "-created_date", 1),
      ]);
      setQuote(q);
      setProposals(props);
      setTimeline(tl);
      setPendency(pend[0] || null);
    } catch (e) {
      setNotFound(true);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const invoke = async (action, extra = {}) => {
    setBusy(true);
    const res = await base44.functions.invoke("quoteProcessAction", { action, quote_id: id, ...extra });
    setBusy(false);
    if (res.data?.error) { alert(res.data.error); return false; }
    await load();
    return true;
  };

  if (!id) return <div className="text-sm text-muted-foreground">Processo não informado.</div>;
  if (notFound) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4 mr-2" /> Voltar</Button>
        <div className="text-sm text-muted-foreground">Este processo não foi encontrado. Ele pode ter sido excluído.</div>
      </div>
    );
  }
  if (loading || !quote) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;

  const isOwner = quote.salesperson_email === user?.email;
  const isAssignedOperator = quote.operator_email === user?.email;
  const isAssignedTransmission = quote.transmission_operator_email === user?.email;

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4 mr-2" /> Voltar</Button>

      <ProcessHeader
        quote={quote}
        proposals={proposals}
        busy={busy}
        onFinalize={() => { const reason = prompt("Motivo da finalização (opcional):"); if (reason !== null) invoke("force_finalize", { reason }); }}
        onReopen={() => { if (confirm("Reabrir este processo? Ele voltará ao status anterior à finalização.")) invoke("reopen"); }}
        canReassignSalesperson={isOperator}
        onReassignSalesperson={(salesperson_email, salesperson_name) => invoke("reassign_salesperson", { salesperson_email, salesperson_name })}
      />

      <Tabs defaultValue="processo" className="w-full">
        <TabsList>
          <TabsTrigger value="processo">Processo</TabsTrigger>
          <TabsTrigger value="apresentacoes">Apresentações</TabsTrigger>
          <TabsTrigger value="interacoes">Histórico de Interações</TabsTrigger>
          <TabsTrigger value="auditoria">Auditoria</TabsTrigger>
        </TabsList>
        <TabsContent value="processo" className="space-y-4">

      <PrepostoAssignment
        quote={quote}
        canEdit={isOperator}
        onAssign={(data) => invoke("assign_preposto", data)}
      />

      {(isOwner || isOperator) && !["cancelada", "negocio_perdido"].includes(quote.status) && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          {quote.status === "negocio_efetivado" ? (
            <>
              <div className="flex items-center gap-2 text-primary">
                <CheckCircle2 className="h-4 w-4" />
                <h3 className="text-sm font-heading font-semibold">Negócio Efetivado</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div><p className="text-muted-foreground">Seguradora</p><p className="font-medium text-foreground">{quote.closed_insurer || "-"}</p></div>
                <div><p className="text-muted-foreground">Prêmio Líquido</p><p className="font-medium text-foreground">R$ {Number(quote.net_premium || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p></div>
                <div><p className="text-muted-foreground">Prêmio Total</p><p className="font-medium text-foreground">R$ {Number(quote.total_premium || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p></div>
                {userRole !== "vendedor" && (
                  <div><p className="text-muted-foreground">Comissão</p><p className="font-medium text-foreground">{Number(quote.commission_rate_worked || 0)}% (R$ {Number(quote.worked_commission || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })})</p></div>
                )}
                <div><p className="text-muted-foreground">Parcelamento</p><p className="font-medium text-foreground">{quote.installments_count ? `${quote.installments_count}x` : "-"}</p></div>
              </div>
              <Button size="sm" variant="outline" onClick={() => setClosingDialogOpen(true)}>Editar Fechamento</Button>
            </>
          ) : (
            <Button size="sm" onClick={() => setClosingDialogOpen(true)} className="bg-primary text-primary-foreground">
              Registrar Fechamento
            </Button>
          )}
        </div>
      )}

      {["atribuida_operador", "em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes", "revisao_solicitada"].includes(quote.status) && (
        <OperatorTransfer
          quote={quote}
          canEdit={isMaster || isAssignedOperator}
          onTransfer={(data) => invoke("manual_assign", data)}
        />
      )}

      {(isOwner || isOperator) ? (
        <CadastroForm
          quote={quote}
          canEdit={true}
          showSendButton={quote.status === "cadastrando" && (isOwner || isMaster)}
          onSent={load}
        />
      ) : (
        <RegistrationSummary quote={quote} />
      )}

      {quote.status === "aguardando_atribuicao" && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-heading font-semibold">Aguardando Atribuição</h3>
          <p className="text-xs text-muted-foreground">Este processo está disponível na fila de operadores.</p>
          {isOperator && (
            <Button disabled={busy} onClick={() => invoke("assign_to_me")} className="bg-primary text-primary-foreground">
              {busy ? "Atribuindo..." : "ATRIBUIR PARA MIM"}
            </Button>
          )}
        </div>
      )}

      {quote.status === "atribuida_operador" && isOperator && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-heading font-semibold">Processo Atribuído</h3>
          <Button disabled={busy} onClick={() => invoke("start_quotation")} className="bg-primary text-primary-foreground">
            {busy ? "Iniciando..." : "Iniciar Cotação"}
          </Button>
        </div>
      )}

      {["pendencia_informacoes", "revisao_solicitada"].includes(quote.status) && (
        <PendencyPanel pendency={pendency} canRespond={isOwner || isMaster} onRespond={(pid, response, attachmentUrl) => invoke("respond_pendency", { pendency_id: pid, response, response_attachment_url: attachmentUrl })} />
      )}

      {["em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes", "revisao_solicitada"].includes(quote.status) && isOperator && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          {quote.status === "em_negociacao_seguradora" ? (
            <div className="flex items-start justify-between gap-3 bg-chart-4/5 border border-chart-4/20 rounded-lg p-3">
              <div>
                <p className="text-sm font-medium text-chart-4">Ainda não apresentada — Em Negociação com a Seguradora</p>
                {quote.insurer_negotiation_note && <p className="text-xs text-muted-foreground mt-1">{quote.insurer_negotiation_note}</p>}
              </div>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => invoke("set_insurer_negotiation", { active: false })}>
                Retomar Cotação
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => { const note = prompt("Observação sobre a negociação (opcional):"); if (note !== null) invoke("set_insurer_negotiation", { active: true, note }); }}>
              Em Negociação com a Seguradora
            </Button>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setPendencyDialogOpen(true)}>Solicitar Pendência</Button>
            {proposals.length > 0 && (
              <Button size="sm" disabled={busy} onClick={() => invoke("send_to_vendor")} className="bg-primary text-primary-foreground">
                {busy ? "Enviando..." : "ENVIAR PARA O VENDEDOR"}
              </Button>
            )}
          </div>
        </div>
      )}

      {["em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes", "revisao_solicitada", "enviada_vendedor", "proposta_apresentada", "em_negociacao"].includes(quote.status) && (
        <ProposalsSection
          proposals={proposals}
          canEdit={isOperator && ["em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes", "revisao_solicitada"].includes(quote.status)}
          onAdd={(proposal) => invoke("add_proposal", { proposal })}
          canChoose={(isOwner || isMaster) && ["enviada_vendedor", "proposta_apresentada", "em_negociacao"].includes(quote.status)}
          onChoose={(p) => { if (confirm(`Confirmar negociação fechada com ${p.insurer}?`)) invoke("close_negotiation", { proposal_id: p.id }); }}
          hideCommission={userRole === "vendedor"}
        />
      )}

      {quote.status === "enviada_vendedor" && (isOwner || isMaster) && (
        <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => invoke("mark_presented")} className="bg-secondary text-secondary-foreground">Marcar Apresentada</Button>
        </div>
      )}

      {["proposta_apresentada", "em_negociacao"].includes(quote.status) && (isOwner || isMaster) && (
        <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => { const d = prompt("Descreva o motivo da revisão:"); if (d) invoke("request_revision", { description: d }); }}>Solicitar Revisão</Button>
          <Button size="sm" variant="destructive" onClick={() => { const r = prompt("Motivo da perda:"); if (r !== null) invoke("mark_lost", { reason: r }); }}>Negócio Perdido</Button>
        </div>
      )}

      {["negociacao_fechada", "dados_fechamento_pendente"].includes(quote.status) && (
        <ClosingForm
          quote={quote}
          canEdit={isOwner || isMaster}
          onSaveDraft={(data) => invoke("save_closing_data", data)}
          onSendToTransmission={(data) => invoke("send_to_transmission", data)}
        />
      )}

      {["aguardando_transmissao", "atribuida_transmissao", "em_transmissao", "pendencia_transmissao", "transmitida"].includes(quote.status) && (
        <TransmissionPanel
          quote={quote}
          isAssigned={isAssignedTransmission}
          isMaster={isMaster}
          onAssignToMe={() => invoke("assign_transmission_to_me")}
          onStart={() => invoke("start_transmission")}
          onMarkTransmitted={(data) => invoke("mark_transmitted", data)}
          onMarkPolicyIssued={(data) => invoke("mark_policy_issued", data)}
        />
      )}

      {quote.status === "apolice_emitida" && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          <p className="text-sm font-medium text-foreground">Apólice nº {quote.transmission_data?.policy_number} emitida com sucesso. Consulte em Apólices.</p>
        </div>
      )}

      {["negocio_perdido", "cancelada"].includes(quote.status) && (
        <div className="bg-destructive/5 border border-destructive/20 rounded-xl p-4">
          <p className="text-sm text-foreground">{quote.lost_reason || "Processo encerrado."}</p>
        </div>
      )}

      <TimelineList events={timeline} />

      <RequestPendencyDialog
        open={pendencyDialogOpen}
        onOpenChange={setPendencyDialogOpen}
        onSubmit={(data) => invoke("request_pendency", { ...data, target_email: quote.salesperson_email })}
      />

      <ClosingRegistrationDialog
        quote={quote}
        open={closingDialogOpen}
        onOpenChange={setClosingDialogOpen}
        hideCommission={userRole === "vendedor"}
        onSubmit={async (data) => { const ok = await invoke("mark_effectuated", data); if (ok) setClosingDialogOpen(false); }}
      />
        </TabsContent>

        <TabsContent value="apresentacoes">
          <PresentationsTab
            quote={quote}
            user={user}
            canEdit={isAssignedOperator || isMaster}
            canSend={isAssignedOperator || isMaster}
          />
        </TabsContent>

        <TabsContent value="interacoes">
          <QuoteInteractionsPanel
            quoteId={id}
            processNumber={quote.process_number}
            resellerId={quote.reseller_id}
            user={user}
          />
        </TabsContent>

        <TabsContent value="auditoria">
          <QuoteAuditLogPanel quoteId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}