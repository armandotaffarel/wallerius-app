import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowLeft, LockKeyhole, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useCrmDashboard from '@/hooks/useCrmDashboard';
import CrmDashboardSummary from '@/components/crm/CrmDashboardSummary';
import ConciliacaoTab from '@/components/crm/ConciliacaoTab';
export default function CrmDashboard() {
  const {user}=useOutletContext()||{};
  const [tab,setTab]=useState('summary');
  const {data,isPending,error,refetch,isFetching}=useCrmDashboard(user);
  if(user?.role!=='master')return <div className="py-20 text-center space-y-4"><LockKeyhole className="h-8 w-8 mx-auto text-muted-foreground"/><h1 className="font-heading text-lg font-semibold">Dashboard exclusivo do MASTER</h1><p className="text-sm text-muted-foreground">Sua operação continua disponível no CRM / Pipeline.</p><Button asChild variant="outline"><Link to="/crm">Voltar ao CRM</Link></Button></div>;
  return <div className="space-y-6 min-w-0">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs text-muted-foreground mb-2">CRM / Pipeline · Visão gerencial exclusiva do MASTER</p><h1 className="text-2xl font-heading font-bold">Dashboard</h1><p className="text-sm text-muted-foreground mt-1">Equipe, pendências e oportunidades em uma visão separada da rotina comercial.</p></div><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/crm"><ArrowLeft className="h-4 w-4"/>Voltar ao CRM</Link></Button><Button variant="outline" disabled={isFetching} onClick={()=>refetch()} aria-label="Atualizar Dashboard"><RefreshCw className="h-4 w-4"/></Button></div></div>
    <div className="flex gap-5 border-b border-border">{[['summary','Visão gerencial'],['audit','Conciliação']].map(([key,label])=><button key={key} onClick={()=>setTab(key)} aria-pressed={tab===key} className={`py-3 border-b-2 text-sm ${tab===key?'border-primary text-primary font-semibold':'border-transparent text-muted-foreground'}`}>{label}</button>)}</div>
    {tab==='audit'?<ConciliacaoTab/>:error?<div role="alert" className="rounded-xl border border-destructive/30 p-5 text-destructive">Não foi possível carregar os indicadores. <button onClick={()=>refetch()} className="underline">Tentar novamente</button></div>:isPending?<p role="status" className="py-16 text-center text-muted-foreground">Carregando indicadores da equipe…</p>:<CrmDashboardSummary data={data}/>}
  </div>;
}