import { useState } from 'react';
import { DragDropContext } from '@hello-pangea/dnd';
import { Plus,LayoutGrid,List } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import PeriodFilter from '@/components/shared/PeriodFilter';
import CrmKpiCard from '@/components/crm/CrmKpiCard';
import CrmPipelineColumn from '@/components/crm/CrmPipelineColumn';
import CrmPipelineList from '@/components/crm/CrmPipelineList';
import useCrmPipelineSummary from '@/hooks/useCrmPipelineSummary';
import { getPeriodRange } from '@/lib/periodPresets';
import { combineCrmQuery,crmScope,crmMoney } from '@/lib/crmWorkspace';
import { normalizeStage } from '@/lib/crmStageMap';
import { pipelineTotal } from '@/lib/crmPipeline';
export default function CrmPipelineTab({user,seller,search,stages,onEdit,onDelete,onQuote,onCreateStage,onDeleteStage}) {
  const [period,setPeriod]=useState('all'),[custom,setCustom]=useState({start:'',end:''}),[view,setView]=useState('kanban'),[moving,setMoving]=useState(false);
  const {toast}=useToast();
  const range=period==='custom'&&custom.start&&custom.end?{start:new Date(`${custom.start}T00:00:00`),end:new Date(`${custom.end}T23:59:59.999`)}:getPeriodRange(period,custom);
  const query=combineCrmQuery(crmScope(user,seller,search),range?{created_date:{$gte:range.start.toISOString(),$lte:range.end.toISOString()}}:{});
  const summary=useCrmPipelineSummary(query), rows=summary.data?.rows||[];
  const active=pipelineTotal(rows.filter(r=>!['emissao','perdido'].includes(normalizeStage(r.stage))));
  const ready=pipelineTotal(rows,['pronto_para_cotar']),quoting=pipelineTotal(rows,['em_cotacao']),presented=pipelineTotal(rows,['proposta_apresentada','negociacao']);
  const move=async({draggableId,source,destination})=>{
    if(!destination||source.droppableId===destination.droppableId||moving)return;
    setMoving(true);
    try{await base44.entities.CRMOpportunity.update(draggableId,{stage:destination.droppableId});await summary.refresh();}
    catch(error){toast({title:'Não foi possível mover a oportunidade',description:error.message,variant:'destructive'});}finally{setMoving(false);}
  };
  const value=v=>summary.isPending?'…':String(v);
  return <div className="space-y-4 min-w-0" data-testid="crm-pipeline" aria-busy={moving}>
    {summary.error?<p role="alert" className="text-destructive text-sm">Não foi possível carregar os indicadores. <button className="underline" onClick={()=>summary.refetch()}>Tentar novamente</button></p>:<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"><CrmKpiCard label="Pipeline potencial" value={summary.isPending?'…':crmMoney(active.premium)} sub={`${value(active.count)} oportunidades`} tone="blue"/><CrmKpiCard label="Sem movimento" value={value(summary.data?.stale)} sub="há mais de 7 dias" tone="orange"/><CrmKpiCard label="Prontas para cotar" value={value(ready.count)} sub="dados completos" tone="purple"/><CrmKpiCard label="Em cotação" value={value(quoting.count)} sub={`${crmMoney(quoting.premium)} potenciais`} tone="blue"/><CrmKpiCard label="Propostas apresentadas" value={value(presented.count)} sub={`${crmMoney(presented.premium)} potenciais`} tone="green"/></div>}
    <div className="flex items-center flex-wrap gap-3"><PeriodFilter value={period} onChange={setPeriod} customRange={custom} onCustomRangeChange={setCustom}/><Button variant="outline" size="icon" aria-label={view==='kanban'?'Exibir lista do Pipeline':'Exibir quadro do Pipeline'} onClick={()=>setView(v=>v==='kanban'?'list':'kanban')}>{view==='kanban'?<List className="h-4 w-4"/>:<LayoutGrid className="h-4 w-4"/>}</Button></div>
    {view==='list'?<CrmPipelineList query={query} total={summary.data?pipelineTotal(rows).count:undefined} onEdit={onEdit}/>:<DragDropContext onDragEnd={move}><div className="flex gap-3 overflow-x-auto pb-3 h-[calc(100vh-360px)] min-h-[400px] kanban-scrollbar">{stages.map(stage=><CrmPipelineColumn key={stage.id} stage={stage} query={query} total={summary.data?pipelineTotal(rows,[normalizeStage(stage.id)]).count:undefined} user={user} onEdit={onEdit} onDelete={onDelete} onQuote={onQuote} onDeleteStage={onDeleteStage}/>)}<button onClick={onCreateStage} className="w-36 shrink-0 border border-dashed border-border rounded-xl flex flex-col items-center justify-center text-muted-foreground gap-2"><Plus className="h-4 w-4"/><span className="text-xs">Nova Coluna</span></button></div></DragDropContext>}
  </div>;
}