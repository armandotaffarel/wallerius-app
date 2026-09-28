import useCrmPipelineRecords from '@/hooks/useCrmPipelineRecords';
import CrmListFooter from '@/components/crm/CrmListFooter';
import { Button } from '@/components/ui/button';
import ClientNameLink from '@/components/crm/ClientNameLink';
import { crmMoney,crmDate,productLabels } from '@/lib/crmWorkspace';
import { stageLabel } from '@/lib/crmStageMap';
export default function CrmPipelineList({query,total,onEdit}) {
  const data=useCrmPipelineRecords(query,total);
  return <div className="bg-card border border-border rounded-xl overflow-hidden" data-testid="crm-pipeline-list"><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead className="bg-muted/30"><tr>{['Cliente','Produto','Prêmio Est.','Estágio','Criado em','Atualizado em','Retorno','Criado por',''].map(h=><th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>)}</tr></thead><tbody>
    {data.rows.map(o=><tr key={o.id} data-pipeline-record={o.id} className="border-t border-border/50 hover:bg-muted/20"><td className="px-4 py-3"><ClientNameLink clientId={o.client_id} name={o.client_name}/></td><td className="px-4 py-3 text-xs">{productLabels[o.product]||o.product||'—'}</td><td className="px-4 py-3">{crmMoney(o.estimated_premium)}</td><td className="px-4 py-3 text-xs">{stageLabel(o.stage)}</td><td className="px-4 py-3 text-xs">{crmDate(o.created_date)}</td><td className="px-4 py-3 text-xs">{crmDate(o.updated_date)}</td><td className="px-4 py-3 text-xs">{crmDate(o.next_followup)}</td><td className="px-4 py-3 text-xs">{o.salesperson_name||'—'}</td><td className="px-4 py-3"><Button size="sm" variant="outline" onClick={()=>onEdit(o)}>Editar</Button></td></tr>)}
    {!data.loading&&!data.error&&!data.rows.length&&<tr><td colSpan={9} className="py-12 text-center text-muted-foreground">Nenhuma oportunidade</td></tr>}
  </tbody></table></div><CrmListFooter data={data}/></div>;
}