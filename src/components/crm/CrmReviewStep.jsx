import { crmDate, crmMoney, channelLabels, resultLabels, returnLabels } from '@/lib/crmWorkspace';
import { stageLabel } from '@/lib/crmStageMap';
import StoredDocumentLink from '@/components/shared/StoredDocumentLink';
export default function CrmReviewStep({ form, ownerLabel }) {
  return <div className="space-y-6">
    <div><h2 className="text-lg font-heading font-semibold">Tudo pronto para acompanhar</h2><p className="text-sm text-muted-foreground mt-1">Confira os dados antes de salvar.</p></div>
    <div><h3 className="text-base font-semibold">{form.client_name}</h3><p className="text-sm text-muted-foreground">{form.client_cpf_cnpj} · {form.city} / {form.state}</p><p className="text-xs text-muted-foreground">{form.client_phone} {form.client_email}</p></div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 border-y border-border py-5">
      <div><p className="text-xs text-muted-foreground">Responsável</p><p className="font-medium mt-1">{form.salesperson_name || ownerLabel || 'A definir'}</p></div>
      <div><p className="text-xs text-muted-foreground">Etapa sugerida</p><p className="font-medium mt-1">{stageLabel(form.stage)}</p></div>
      <div><p className="text-xs text-muted-foreground">Contato registrado</p><div className="font-medium mt-1">{form.had_contact === false ? 'Primeira abordagem programada' : <>{channelLabels[form.contact_channel]} · {crmDate(form.contact_date)}</>}<span className="block text-sm">{resultLabels[form.contact_result]}</span></div></div>
      <div><p className="text-xs text-muted-foreground">Próximo retorno</p><p className="font-medium mt-1">{crmDate(form.next_followup)} {form.next_followup_time}</p><p className="text-sm">{form.contact_result && !['realizado', 'outro_contato'].includes(form.contact_result) ? 'Contatos frustrados' : returnLabels[form.return_kind]}</p></div>
    </div>
    <div><p className="text-xs text-muted-foreground">Próxima ação</p><p className="mt-1">{form.next_action || 'Não informado'}</p></div>
    <div><p className="text-xs text-muted-foreground">Registro da conversa</p><p className="mt-1 whitespace-pre-wrap text-sm">{form.conversation_notes}</p></div>
    <div><p className="text-xs text-muted-foreground">Demanda identificada</p><p className="font-medium mt-1">{form.ramo || 'Ramo a identificar'}</p><p className="text-sm whitespace-pre-wrap">{form.risk_description || 'Informações a complementar'}</p><p className="text-sm">Prêmio estimado: {crmMoney(form.estimated_premium)}</p><p className="text-sm">Vencimento atual: {crmDate(form.current_policy_end_date)}</p></div>
    {!!form.documents?.length && <div className="space-y-2"><h3 className="text-sm font-semibold">Documentos</h3>{form.documents.map((d, i) => <div key={i} className="text-xs"><StoredDocumentLink uri={d.url} label={d.name} /></div>)}</div>}
    <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">Este cadastro organiza o acompanhamento. Ele não registra prêmio efetivado, comissão ou fechamento financeiro.</p>
  </div>;
}