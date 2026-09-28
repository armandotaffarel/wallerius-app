import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { crmDate, channelLabels, resultLabels, returnLabels } from '@/lib/crmWorkspace';
export default function CrmOpportunityHistory({opp}) {
  const {data,isPending,error}=useQuery({queryKey:['crm-history-tasks',opp.id],queryFn:()=>base44.entities.Task.filter({opportunity_id:opp.id},{sort:'-created_date',limit:25})});
  return <section className="rounded-xl border border-border bg-card p-5 space-y-5">
    <h2 className="font-heading font-semibold">Histórico de contatos e atividades</h2>
    {[...(opp.contact_history||[])].reverse().map((h,i)=><div key={i} className="border-l-2 border-primary/30 pl-4 space-y-1">{h.contact_code&&<p className="text-[10px] font-semibold text-primary">Contato {h.contact_code}</p>}<p className="text-xs text-muted-foreground">{crmDate(h.date)} · {h.user_name||'Responsável não informado'} · {channelLabels[h.channel]||'Canal não informado'}</p><p className="text-xs font-medium">{h.kind==='agenda_concluida'?'Agenda concluída':(resultLabels[h.result]||'Contato registrado')}</p><p className="text-sm whitespace-pre-wrap">{h.notes}</p>{h.next_followup&&<p className="text-xs text-muted-foreground">Retorno: {crmDate(h.next_followup)} {h.next_followup_time} · {returnLabels[h.return_kind]||'Tentativa'} · {h.next_action}</p>}</div>)}
    {!opp.contact_history?.length&&<p className="whitespace-pre-wrap text-sm">{opp.conversation_notes||'Nenhum contato detalhado registrado.'}</p>}
    {isPending&&<p className="text-xs text-muted-foreground">Carregando atividades vinculadas…</p>}{error&&<p role="alert" className="text-xs text-destructive">Não foi possível carregar as atividades.</p>}
    {data?.items.map(t=><div key={t.id} className="border-t border-border pt-4"><p className="text-xs text-muted-foreground">{crmDate(t.completed_at||t.created_date)} · {t.assignee_name} · {t.completed?'Concluída':'Pendente'}</p><h3 className="text-sm font-medium mt-1">{t.title}</h3><p className="text-sm text-muted-foreground whitespace-pre-wrap">{t.description||t.notes}</p></div>)}
    {data?.has_more&&<p className="text-xs text-muted-foreground">Exibindo as 25 atividades mais recentes; as demais permanecem na aba Tarefas.</p>}
    <p className="text-xs text-muted-foreground border-t border-border pt-4">Oportunidade criada em {crmDate(opp.created_date)} · {opp.salesperson_name||'Não informado'}</p>
  </section>;
}