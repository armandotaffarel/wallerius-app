import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ClipboardList, Pencil, FileText } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import StoredDocumentLink from '@/components/shared/StoredDocumentLink';
import CrmOpportunityHistory from '@/components/crm/CrmOpportunityHistory';
import CrmContatoInline from '@/components/crm/CrmContatoInline';
import CreateTaskFromOpportunityDialog from '@/components/crm/CreateTaskFromOpportunityDialog';
import { useToast } from '@/components/ui/use-toast';
import { crmDate, crmMoney, channelLabels, returnLabels, resultLabels, terminalStages, productLabels } from '@/lib/crmWorkspace';
import { stageLabel, quoteStatusLabel, quoteStatusColor } from '@/lib/crmStageMap';

function InfoField({ label, value, fallback = 'Não informado' }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm font-medium mt-0.5">{value || fallback}</p>
    </div>
  );
}

export default function CrmOpportunityDetail({ opp, onBack, onEdit, onContact, onQuote, onRefresh }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);

  // Renovação quando a etapa é "renewal" ou há apólice/seguradora anterior informada.
  const isRenewal = opp.stage === 'renewal' || !!(opp.current_insurer || opp.current_policy_end_date);
  const dealKind = isRenewal ? 'Renovação' : 'Seguro Novo';

  // Cada tarefa criada vira um aviso dentro do processo (linha do tempo de atividades).
  const handleTaskCreated = () => {
    toast({ title: 'Tarefa criada', description: 'O aviso foi registrado no processo do cliente.' });
    qc.invalidateQueries({ queryKey: ['crm-history-tasks', opp.id] });
    if (onRefresh) onRefresh();
  };

  return (
    <div className="space-y-6" data-testid="crm-opportunity-detail">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <p className="text-xs text-muted-foreground">CRM / Pipeline · {opp.salesperson_name || 'Responsável não informado'}</p>
        <Button variant="outline" onClick={onBack}>Voltar aos registros</Button>
      </div>

      {/* INFORMAÇÕES BÁSICAS — bloco em destaque, fácil acesso */}
      <section className="rounded-xl border border-primary/30 bg-primary/5 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Nome do cliente</p>
            <h1 className="text-xl font-heading font-bold">{opp.client_name}</h1>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold border ${isRenewal ? 'bg-chart-3/15 text-chart-3 border-chart-3/30' : 'bg-secondary/10 text-secondary border-secondary/20'}`}>
            {dealKind}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <InfoField label="CPF / CNPJ" value={opp.client_cpf_cnpj} />
          <InfoField label="Cidade / Estado" value={[opp.city, opp.state].filter(Boolean).join(' / ')} />
          <InfoField label="Ramo do seguro" value={opp.ramo || productLabels[opp.product]} fallback="A identificar" />
          <InfoField label="Telefone" value={opp.client_phone} />
          <InfoField label="E-mail" value={opp.client_email} />
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)] gap-6 items-start">
        <div className="space-y-5">
          <section className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] uppercase tracking-wider rounded bg-muted px-2 py-1">{stageLabel(opp.stage)}</span>
              {opp.quotation_id && (
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: quoteStatusColor(opp.quotation_status) }} />
                  <span className="text-xs font-medium" style={{ color: quoteStatusColor(opp.quotation_status) }}>{quoteStatusLabel(opp.quotation_status)}</span>
                  <span className="text-xs text-muted-foreground">· Cotação nº {opp.quotation_number}</span>
                </div>
              )}
            </div>
            <div>
              <h2 className="font-heading font-semibold mt-3">Próxima ação</h2>
              <p className="text-xs text-muted-foreground mt-1">{resultLabels[opp.contact_result] || 'Contato a classificar'} · {returnLabels[opp.return_kind] || 'Tipo de retorno não informado'}</p>
              <p className="text-lg font-medium mt-3">{crmDate(opp.next_followup)} {opp.next_followup_time}</p>
              <p className="text-sm mt-1">{opp.next_action || 'Próxima ação a definir'}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!terminalStages.includes(opp.stage) && <Button onClick={() => onContact(opp)}>Registrar contato (guiado)</Button>}
              <Button variant="outline" onClick={() => setTaskDialogOpen(true)}><ClipboardList className="h-4 w-4 mr-2" />Criar tarefa</Button>
              <Button variant="outline" onClick={() => onEdit(opp)}><Pencil className="h-4 w-4 mr-2" />Editar cadastro</Button>
              {opp.quotation_id
                ? <Button asChild variant="outline"><Link to={`/quote-process?id=${opp.quotation_id}`}><FileText className="h-4 w-4 mr-2" />Acompanhar cotação</Link></Button>
                : <Button variant="outline" onClick={() => onQuote(opp)}><FileText className="h-4 w-4 mr-2" />Abrir cotação</Button>}
            </div>
          </section>

          {/* Campo de registro de contato — aparece no histórico abaixo */}
          <CrmContatoInline opp={opp} onSaved={onRefresh} />

          <CrmOpportunityHistory opp={opp} />
        </div>
        <aside className="rounded-xl border border-border bg-card p-5 space-y-5">
          <div>
            <h2 className="font-heading font-semibold">Dados da oportunidade</h2>
            <p className="text-sm mt-3">{opp.ramo || productLabels[opp.product] || 'Ramo a identificar'}</p>
            <p className="text-xs text-muted-foreground mt-1">{opp.client_phone || 'Telefone não informado'}<br />{opp.client_email || 'E-mail não informado'}</p>
          </div>
          <div className="border-t border-border pt-4 text-sm space-y-2">
            <p><span className="text-muted-foreground">Prêmio estimado: </span>{crmMoney(opp.estimated_premium)}</p>
            <p><span className="text-muted-foreground">Seguradora atual: </span>{opp.current_insurer || 'Não informada'}</p>
            <p><span className="text-muted-foreground">Vencimento: </span>{crmDate(opp.current_policy_end_date)}</p>
            <p><span className="text-muted-foreground">Canal: </span>{channelLabels[opp.contact_channel] || 'Não informado'}</p>
          </div>
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-medium">Demanda e bens</h3>
            <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap">{opp.risk_description || 'Não informado'}</p>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <p className="text-xs text-muted-foreground">Área (ha)</p>
                <p className="text-sm">{opp.area_ha ? `${opp.area_ha} ha` : 'Não informado'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Cultura (se for seguro lavoura)</p>
                <p className="text-sm">{opp.culture || 'Não informado'}</p>
              </div>
            </div>
            {(opp.insured_items || []).length > 0 && (
              <div className="mt-3">
                <p className="text-xs text-muted-foreground">Bens segurados</p>
                {(opp.insured_items || []).map((item, i) => <p key={i} className="text-sm mt-1">{item}</p>)}
              </div>
            )}
          </div>
          {opp.closing && opp.closing.insurer && (
            <div className="border-t border-border pt-4">
              <h3 className="text-sm font-medium">Fechamento (cotação)</h3>
              <div className="text-sm mt-2 space-y-1">
                <p><span className="text-muted-foreground">Seguradora: </span>{opp.closing.insurer}</p>
                <p><span className="text-muted-foreground">Prêmio líquido: </span>{crmMoney(opp.closing.net_premium)}</p>
                {opp.closing.coverage_start && <p><span className="text-muted-foreground">Vigência: </span>{crmDate(opp.closing.coverage_start)} → {crmDate(opp.closing.coverage_end)}</p>}
                {opp.closing.salesperson_name && <p><span className="text-muted-foreground">Vendedor: </span>{opp.closing.salesperson_name}</p>}
              </div>
            </div>
          )}
          {opp.notes && <div className="border-t border-border pt-4"><h3 className="text-sm font-medium">Observações</h3><p className="text-sm mt-2 whitespace-pre-wrap">{opp.notes}</p></div>}
          {opp.loss_reason && <p className="text-sm">Motivo da perda: {opp.loss_reason}</p>}
          <div className="border-t border-border pt-4 space-y-2">
            <h3 className="text-sm font-medium">Documentos</h3>
            {(opp.documents || []).map((d, i) => <div key={i} className="text-xs break-words"><StoredDocumentLink uri={d.url} label={d.name} /></div>)}
            {!opp.documents?.length && <p className="text-xs text-muted-foreground">Nenhum documento anexado.</p>}
          </div>
        </aside>
      </div>
      <CreateTaskFromOpportunityDialog open={taskDialogOpen} onOpenChange={setTaskDialogOpen} opp={opp} onCreated={handleTaskCreated} />
    </div>
  );
}