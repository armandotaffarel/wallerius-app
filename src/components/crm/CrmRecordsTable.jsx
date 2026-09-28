import { useState } from 'react';
import { Button } from '@/components/ui/button';
import useCrmRecords from '@/hooks/useCrmRecords';
import CrmListFooter from '@/components/crm/CrmListFooter';
import { crmScope, combineCrmQuery, activeCrmQuery, crmDate, resultLabels, productLabels } from '@/lib/crmWorkspace';
import { stageLabel } from '@/lib/crmStageMap';
const filters = { all: {}, active: activeCrmQuery, won: {stage:{$in:['won','emissao']}}, lost: {stage:{$in:['lost','perdido']}} };
export default function CrmRecordsTable({ user, seller, search, onOpen }) {
  const [status,setStatus]=useState('all');
  const data=useCrmRecords(combineCrmQuery(crmScope(user,seller,search),filters[status]));
  return <section className="space-y-4">
    <div className="flex gap-2 flex-wrap" aria-label="Situação dos registros">{[['all','Todos'],['active','Em acompanhamento'],['won','Ganhos / Em emissão'],['lost','Perdidos / Encerrados']].map(([key,label])=><Button key={key} size="sm" variant={status===key?'default':'outline'} aria-pressed={status===key} onClick={()=>setStatus(key)}>{label}</Button>)}</div>
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border"><h2 className="font-heading font-semibold">Todos os registros</h2><p className="text-xs text-muted-foreground mt-1">Consulte oportunidades ativas e o histórico dos registros concluídos.</p></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead className="bg-muted/40"><tr>{['Cliente / Oportunidade','Ramo / Responsável','Situação','Próximo retorno',''].map((h,i)=><th key={i} className="px-5 py-3 text-left text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{h}</th>)}</tr></thead><tbody>
        {data.rows.map(o=><tr key={o.id} className="border-t border-border/60 hover:bg-muted/20" data-crm-record={o.id}>
          <td className="px-5 py-4"><p className="font-medium">{o.client_name}</p><p className="text-xs text-muted-foreground">{[o.city,o.state].filter(Boolean).join(' / ') || 'Local não informado'}</p></td>
          <td className="px-5 py-4"><p>{o.ramo || productLabels[o.product] || 'A identificar'}</p><p className="text-xs text-muted-foreground">{o.salesperson_name || 'Sem responsável'}</p></td>
          <td className="px-5 py-4"><span className="text-[10px] uppercase tracking-wider rounded bg-muted px-2 py-1">{stageLabel(o.stage)}</span><p className="text-xs text-muted-foreground mt-2">{resultLabels[o.contact_result] || 'Contato a classificar'}</p></td>
          <td className="px-5 py-4"><p>{crmDate(o.next_followup)} {o.next_followup_time}</p><p className="text-xs text-muted-foreground max-w-52 truncate">{o.next_action || 'Próxima ação a definir'}</p></td>
          <td className="px-5 py-4"><Button size="sm" variant="outline" onClick={()=>onOpen(o)}>Abrir histórico</Button></td>
        </tr>)}
        {!data.loading&&!data.error&&!data.rows.length&&<tr><td colSpan={5} className="p-10 text-center text-muted-foreground">Nenhum registro neste filtro.</td></tr>}
      </tbody></table></div><CrmListFooter data={data}/>
    </div>
  </section>;
}