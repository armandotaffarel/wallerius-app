import { Droppable,Draggable } from '@hello-pangea/dnd';
import { Trash2 } from 'lucide-react';
import OpportunityCard from '@/components/crm/OpportunityCard';
import CrmListFooter from '@/components/crm/CrmListFooter';
import useCrmPipelineRecords from '@/hooks/useCrmPipelineRecords';
import { combineCrmQuery } from '@/lib/crmWorkspace';
import { pipelineStages } from '@/lib/crmPipeline';
export default function CrmPipelineColumn({stage,query,total,user,onEdit,onDelete,onQuote,onDeleteStage}) {
  const data=useCrmPipelineRecords(combineCrmQuery(query,{stage:{$in:pipelineStages(stage.id)}}),total);
  return <section className="w-[260px] shrink-0 flex flex-col border border-border rounded-xl bg-card overflow-hidden" style={{borderTop:`2px solid ${stage.color}`}} data-pipeline-column={stage.id}>
    <div className="px-3 py-3 border-b border-border flex items-center justify-between gap-2"><h3 className="text-xs font-semibold">{stage.label}</h3><span className="text-xs bg-muted rounded-full px-2 py-0.5" data-pipeline-total={stage.id}>{total??'…'}</span>{stage.custom&&<button aria-label={`Excluir coluna ${stage.label}`} onClick={()=>onDeleteStage(stage)}><Trash2 className="h-3 w-3 text-muted-foreground"/></button>}</div>
    <Droppable droppableId={stage.id}>{(provided,snapshot)=><div ref={provided.innerRef} {...provided.droppableProps} className={`p-2 overflow-y-auto flex-1 min-h-20 ${snapshot.isDraggingOver?'bg-primary/5':''}`}>
      {data.rows.map((opp,index)=><Draggable key={opp.id} draggableId={opp.id} index={index}>{prov=><div ref={prov.innerRef} {...prov.draggableProps} {...prov.dragHandleProps} style={prov.draggableProps.style} className="mb-2"><OpportunityCard opp={opp} userRole={user?.role} onEdit={()=>onEdit(opp)} onDelete={()=>onDelete(opp.id)} onCreateQuote={onQuote}/></div>}</Draggable>)}{provided.placeholder}
      {!data.loading&&!data.error&&!data.rows.length&&<p className="text-xs text-muted-foreground py-8 text-center">Nenhuma oportunidade</p>}
    </div>}</Droppable><CrmListFooter data={data}/>
  </section>;
}