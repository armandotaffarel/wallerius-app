import { useState } from 'react';
import { addDays, format } from 'date-fns';
import { Button } from '@/components/ui/button';
import useCrmRecords from '@/hooks/useCrmRecords';
import CrmListFooter from '@/components/crm/CrmListFooter';
import { crmScope, combineCrmQuery, activeCrmQuery, crmToday, crmDate, productLabels } from '@/lib/crmWorkspace';
export default function CrmExpiryTab({user,seller,search,onOpen}) {
  const [period,setPeriod]=useState('all'); const today=crmToday();
  const dateQuery=period==='pending'?{$or:[{current_policy_end_date:{$exists:false}},{current_policy_end_date:null},{current_policy_end_date:''}]}:period==='all'?{current_policy_end_date:{$gt:''}}:{current_policy_end_date:{$gte:today,$lte:format(addDays(new Date(today+'T12:00:00'),Number(period)),'yyyy-MM-dd')}};
  const data=useCrmRecords(combineCrmQuery(crmScope(user,seller,search),activeCrmQuery,dateQuery),'current_policy_end_date');
  return <div className="space-y-4">
    <div><h2 className="font-heading text-lg font-semibold">Vencimentos das oportunidades</h2><p className="text-sm text-muted-foreground mt-1">Datas informadas no CRM, sem presumir vencimentos e sem substituir o módulo de Renovações.</p></div>
    <div className="flex gap-2 flex-wrap">{[['all','Informados'],['30','Até 30 dias'],['60','Até 60 dias'],['pending','A confirmar']].map(([key,label])=><Button key={key} variant={period===key?'default':'outline'} size="sm" aria-pressed={period===key} onClick={()=>setPeriod(key)}>{label}</Button>)}</div>
    <div className="rounded-xl border border-border bg-card overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-sm"><thead className="bg-muted/40"><tr>{['Cliente','Ramo / Seguradora','Vencimento','Responsável',''].map((h,i)=><th key={i} className="text-left px-5 py-3 text-xs text-muted-foreground font-medium">{h}</th>)}</tr></thead><tbody>{data.rows.map(o=><tr key={o.id} className="border-t border-border"><td className="p-5 font-medium">{o.client_name}</td><td className="p-5">{o.ramo||productLabels[o.product]||'A identificar'}<p className="text-xs text-muted-foreground">{o.current_insurer||'Seguradora não informada'}</p></td><td className="p-5">{crmDate(o.current_policy_end_date)}{o.current_policy_end_date&&o.current_policy_end_date<today&&<p className="text-xs text-destructive">Vencido</p>}</td><td className="p-5">{o.salesperson_name||'Não informado'}</td><td className="p-5"><Button size="sm" variant="outline" onClick={()=>onOpen(o)}>Abrir histórico</Button></td></tr>)}</tbody></table></div>{!data.loading&&!data.error&&!data.rows.length&&<p className="p-10 text-center text-sm text-muted-foreground">Nenhuma oportunidade neste filtro.</p>}<CrmListFooter data={data}/></div>
  </div>;
}