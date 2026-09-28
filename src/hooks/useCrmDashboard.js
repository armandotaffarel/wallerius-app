import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { activeCrmQuery, crmToday, combineCrmQuery, failedResults } from '@/lib/crmWorkspace';
export default function useCrmDashboard(user) {
  const client=useQueryClient(); const today=crmToday();
  const query=useQuery({queryKey:['crm-dashboard',user?.id,today],enabled:user?.role==='master',queryFn:async()=>{
    const O=base44.entities.CRMOpportunity;
    const overdue=combineCrmQuery(activeCrmQuery,{next_followup:{$gt:'',$lt:today}});
    const [active,potential,late,missing,failed,tasks,stages,sellers,priorities,users]=await Promise.all([
      O.count(activeCrmQuery),O.aggregate({query:activeCrmQuery,sum:'estimated_premium'}),O.count(overdue),
      O.count(combineCrmQuery(activeCrmQuery,{$or:[{next_followup:{$exists:false}},{next_followup:null},{next_followup:''}]})),
      O.count(combineCrmQuery(activeCrmQuery,{contact_result:{$in:failedResults}})),
      base44.entities.Task.count({completed:{$ne:true},stage:{$nin:['closed_won','closed_lost']},due_date:{$gt:'',$lt:today}}),
      O.aggregate({groupBy:'stage',limit:100}),O.aggregate({query:activeCrmQuery,groupBy:'salesperson_email',sum:'estimated_premium',sort:'-count',limit:1000}),
      O.filter(overdue,{sort:'next_followup',limit:10}),base44.functions.invoke('listAllUsersBasic',{})
    ]);
    return {active,potential:potential.rows?.[0]?.sum_estimated_premium||0,late,missing,failed,tasks,stages,sellers,priorities:priorities.items,users:users.data?.users||[]};
  }});
  useEffect(()=>{
    if(user?.role!=='master')return;
    const invalidate=()=>client.invalidateQueries({queryKey:['crm-dashboard']});
    const off=base44.entities.CRMOpportunity.subscribe(invalidate),offTasks=base44.entities.Task.subscribe(invalidate);
    return ()=>{off();offTasks();};
  },[client,user?.role]);
  return query;
}