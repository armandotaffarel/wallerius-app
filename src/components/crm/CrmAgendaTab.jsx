import { useState } from 'react';
import { Button } from '@/components/ui/button';
import CrmReturnLane from '@/components/crm/CrmReturnLane';
export default function CrmAgendaTab(props) {
  const [tab,setTab]=useState('retornos');
  return <div className="space-y-5">
    <div><h2 className="font-heading text-lg font-semibold">Sua próxima conversa começa aqui</h2><p className="text-sm text-muted-foreground mt-1">Retornos ordenados por data. Registros antigos sem classificação continuam disponíveis em “A classificar”.</p></div>
    <div className="flex gap-2 flex-wrap">{[['retornos','Filas de retorno'],['frustrados','Contatos frustrados'],['pendentes','A classificar']].map(([key,label])=><Button key={key} size="sm" variant={tab===key?'default':'outline'} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</Button>)}</div>
    {tab==='retornos'?<div className="grid grid-cols-1 lg:grid-cols-2 gap-5"><CrmReturnLane {...props} kind="combinado" title="Combinado com o segurado" description="Compromissos confirmados com o cliente."/><CrmReturnLane {...props} kind="proprio" title="Agendado por mim" description="Iniciativas de acompanhamento do vendedor."/></div>
      :<CrmReturnLane {...props} kind={tab} title={tab==='frustrados'?'Contatos frustrados':'Retornos a classificar'} description={tab==='frustrados'?'Tentativas sem resposta, inválidas ou recusadas.':'Registre o contato para definir o tipo de retorno, sem perder o histórico.'}/>}
  </div>;
}