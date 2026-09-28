import { useEffect, useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { combineCrmQuery,activeCrmQuery } from '@/lib/crmWorkspace';
export default function useCrmPipelineSummary(query) {
  const client=useQueryClient();
  const [cutoff]=useState(()=>new Date(Date.now()-7*86400000).toISOString());
  const result=useQuery({queryKey:['crm-pipeline-summary',query,cutoff],queryFn:async()=>{
    const [groups,stale]=await Promise.all([
      base44.entities.CRMOpportunity.aggregate({query,groupBy:'stage',sum:'estimated_premium',limit:1000}),
      base44.entities.CRMOpportunity.count(combineCrmQuery(query,activeCrmQuery,{updated_date:{$lt:cutoff}})),
    ]);
    return {rows:groups.rows,stale};
  }});
  const refresh=()=>Promise.all(['crm-pipeline-records','crm-pipeline-summary','crm-records','crm-count','crm-dashboard'].map(key=>client.invalidateQueries({queryKey:[key]})));
  useEffect(()=>base44.entities.CRMOpportunity.subscribe(refresh),[client]);
  return {...result,refresh};
}