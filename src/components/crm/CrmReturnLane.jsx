import { useState } from 'react';
import { Button } from '@/components/ui/button';
import useCrmRecords from '@/hooks/useCrmRecords';
import CrmListFooter from '@/components/crm/CrmListFooter';
import ConcluirAgendaDialog from '@/components/crm/ConcluirAgendaDialog';
import { crmScope, combineCrmQuery, agendaLaneQuery, queueQueries, crmDate, crmToday, resultLabels } from '@/lib/crmWorkspace';
export default function CrmReturnLane({ kind, title, description, user, seller, search, onOpen, onContact }) {
  const [concluding,setConcluding]=useState(null);
  const data=useCrmRecords(combineCrmQuery(crmScope(user,seller,search),agendaLaneQuery,queueQueries[kind]),'next_followup');
  return <section className="rounded-xl border border-border bg-card overflow-hidden min-w-0 flex flex-col">
    <div className="p-5 border-b border-border"><div className="flex items-center justify-between gap-3"><h3 className="font-heading font-semibold">{title}</h3><span className="rounded-md bg-muted text-xs px-2 py-1">{data.total ?? '…'}</span></div><p className="text-xs text-muted-foreground mt-2">{description}</p></div>
    <div className="px-5 flex-1">
      {data.rows.map(o=>{const overdue=o.next_followup&&o.next_followup.slice(0,10)<crmToday();return <article key={o.id} className="py-5 border-b border-border last:border-0" data-crm-record={o.id}>
        <div className="flex justify-between gap-2 text-xs"><span className={overdue?'text-destructive font-medium':'text-primary'}>{overdue?'Atrasado · ':''}{crmDate(o.next_followup)}</span><span className="text-muted-foreground">{o.next_followup_time || 'Horário livre'}</span></div>
        <h4 className="font-semibold mt-3">{o.client_name}</h4><p className="text-xs text-muted-foreground mt-1">{[o.city,o.state].filter(Boolean).join(' / ')} · {o.salesperson_name || 'Responsável não informado'}</p>
        <p className="text-sm mt-3">{o.next_action || 'Definir próxima ação'}</p>{kind==='frustrados'&&<p className="text-xs text-destructive mt-1">{resultLabels[o.contact_result]}</p>}
        <div className="flex gap-2 flex-wrap mt-4"><Button variant="outline" size="sm" onClick={()=>onOpen(o)}>Abrir histórico</Button><Button variant="ghost" size="sm" onClick={()=>onContact(o)}>Registrar contato</Button><Button variant="secondary" size="sm" onClick={()=>setConcluding(o)}>Concluir</Button></div>
      </article>;})}
      {!data.loading&&!data.error&&!data.rows.length&&<p className="text-sm text-muted-foreground text-center py-12">Nenhum retorno nesta fila.</p>}
    </div><CrmListFooter data={data}/>
    <ConcluirAgendaDialog open={!!concluding} opp={concluding} user={user} onOpenChange={(o)=>{ if(!o) setConcluding(null); }} />
    </section>;
    }