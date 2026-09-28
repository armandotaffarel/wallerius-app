import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { crmDate, crmToday, channelLabels, resultLabels, returnLabels } from '@/lib/crmWorkspace';
import { Phone, Mail, Users, MessageCircle, CheckCircle2, Clock, XCircle, Ban, CalendarCheck, ListChecks, CalendarOff, Flag, CalendarClock } from 'lucide-react';

const channelIcon = { ligacao: Phone, email: Mail, presencial: Users, whatsapp: MessageCircle };
const resultStyle = {
  realizado: { icon: CheckCircle2, badge: 'bg-secondary/10 text-secondary border-secondary/30' },
  sem_resposta: { icon: Clock, badge: 'bg-chart-3/10 text-chart-3 border-chart-3/30' },
  invalido: { icon: XCircle, badge: 'bg-destructive/10 text-destructive border-destructive/30' },
  recusado: { icon: Ban, badge: 'bg-destructive/10 text-destructive border-destructive/30' },
};

export default function CrmOpportunityHistory({ opp }) {
  const { data, isPending, error } = useQuery({
    queryKey: ['crm-history-tasks', opp.id],
    queryFn: () => base44.entities.Task.filter({ opportunity_id: opp.id }, { sort: '-created_date', limit: 25 }),
  });

  const contacts = [...(opp.contact_history || [])].reverse();
  const tasks = data?.items || [];

  const ContactEntry = ({ h }) => {
    const isConcluded = h.kind === 'agenda_concluida';
    const Icon = isConcluded ? CalendarCheck : (channelIcon[h.channel] || Phone);
    const style = isConcluded
      ? { badge: 'bg-secondary/10 text-secondary border-secondary/30' }
      : (resultStyle[h.result] || { badge: 'bg-muted text-muted-foreground border-border' });
    const label = isConcluded ? 'Agenda concluída' : (resultLabels[h.result] || 'Contato registrado');
    return (
      <div className="flex gap-3">
        <div className="flex flex-col items-center">
          <span className={`grid place-items-center h-9 w-9 rounded-full border ${style.badge}`}>
            <Icon className="h-4 w-4" />
          </span>
          <span className="w-px flex-1 bg-border mt-1" />
        </div>
        <div className="flex-1 pb-5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-md border ${style.badge}`}>{label}</span>
            {h.contact_code && <span className="text-[11px] font-semibold text-primary">{h.contact_code}</span>}
            <span className="text-xs text-muted-foreground">{crmDate(h.date)} · {h.user_name || 'Responsável não informado'}</span>
          </div>
          {h.notes && <p className="text-sm mt-1.5 whitespace-pre-wrap">{h.notes}</p>}
          {h.next_followup && (
            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1.5">
              <CalendarCheck className="h-3.5 w-3.5" />
              Retorno: {crmDate(h.next_followup)} {h.next_followup_time} · {returnLabels[h.return_kind] || 'Tentativa'} · {h.next_action || 'Sem ação definida'}
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5 space-y-7">
      {/* Contatos */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <h2 className="font-heading font-semibold text-sm">Contatos registrados</h2>
          <span className="text-xs text-muted-foreground">({contacts.length})</span>
        </div>
        {contacts.length ? contacts.map((h, i) => <ContactEntry key={i} h={h} />)
          : <div className="flex items-start gap-3">
              <span className="grid place-items-center h-9 w-9 rounded-full border bg-muted text-muted-foreground"><CalendarOff className="h-4 w-4" /></span>
              <p className="text-sm text-muted-foreground pt-2 whitespace-pre-wrap">{opp.conversation_notes || 'Nenhum contato detalhado registrado.'}</p>
            </div>}
      </div>

      {/* Atividades vinculadas — mensuração */}
      <div className="space-y-4 border-t border-border pt-5">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-heading font-semibold text-sm">Atividades vinculadas</h2>
          <span className="text-xs text-muted-foreground">({tasks.length})</span>
        </div>
        {isPending && <p className="text-xs text-muted-foreground">Carregando atividades vinculadas…</p>}
        {error && <p role="alert" className="text-xs text-destructive">Não foi possível carregar as atividades.</p>}
        {!isPending && !error && tasks.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma atividade vinculada.</p>}
        {!isPending && !error && tasks.length > 0 && (() => {
          const todayStr = crmToday();
          const isOpen = (t) => !t.completed && !['closed_won', 'closed_lost'].includes(t.stage);
          const isOverdue = (t) => isOpen(t) && t.due_date && t.due_date.slice(0, 10) < todayStr;
          const openTasks = tasks.filter(isOpen);
          const doneTasks = tasks.filter((t) => !isOpen(t));
          const overdueTasks = openTasks.filter(isOverdue);
          const highTasks = openTasks.filter((t) => t.priority === 'high');
          const pct = tasks.length ? Math.round((doneTasks.length / tasks.length) * 100) : 0;
          const sorted = [
            ...openTasks.sort((a, b) => {
              const ao = isOverdue(a) ? 1 : 0, bo = isOverdue(b) ? 1 : 0;
              if (ao !== bo) return bo - ao;
              const ah = a.priority === 'high' ? 1 : 0, bh = b.priority === 'high' ? 1 : 0;
              if (ah !== bh) return bh - ah;
              const ad = a.due_date ? new Date(a.due_date).getTime() : Infinity;
              const bd = b.due_date ? new Date(b.due_date).getTime() : Infinity;
              return ad - bd;
            }),
            ...doneTasks.sort((a, b) => new Date(b.completed_at || b.created_date).getTime() - new Date(a.completed_at || a.created_date).getTime()),
          ];
          const kpis = [
            { label: 'Total', value: tasks.length, tone: 'text-foreground' },
            { label: 'Pendentes', value: openTasks.length, tone: 'text-primary' },
            { label: 'Atrasadas', value: overdueTasks.length, tone: 'text-destructive' },
            { label: 'Concluídas', value: doneTasks.length, tone: 'text-secondary' },
            { label: 'Conclusão', value: `${pct}%`, tone: 'text-foreground' },
          ];
          return (
            <>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {kpis.map((k) => (
                  <div key={k.label} className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-center">
                    <p className={`text-lg font-heading font-semibold ${k.tone}`}>{k.value}</p>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{k.label}</p>
                  </div>
                ))}
              </div>
              {highTasks.length > 0 && (
                <p className="text-xs text-destructive flex items-center gap-1.5"><Flag className="h-3.5 w-3.5" />{highTasks.length} atividade(s) de prioridade alta pendente(s)</p>
              )}
              {sorted.map((t) => {
                const overdue = isOverdue(t);
                const high = t.priority === 'high' && isOpen(t);
                return (
                  <div key={t.id} className={`flex gap-3 ${high ? 'border-l-4 border-l-destructive pl-3 -ml-3 rounded-r-md bg-destructive/5' : ''}`}>
                    <div className="flex flex-col items-center">
                      <span className={`grid place-items-center h-9 w-9 rounded-full border ${t.completed ? 'bg-secondary/10 text-secondary border-secondary/30' : overdue ? 'bg-destructive/10 text-destructive border-destructive/30' : 'bg-primary/10 text-primary border-primary/30'}`}>
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="flex-1 pb-4 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-md border ${t.completed ? 'bg-secondary/10 text-secondary border-secondary/30' : overdue ? 'bg-destructive/10 text-destructive border-destructive/30' : 'bg-primary/10 text-primary border-primary/30'}`}>
                          {t.completed ? 'Concluída' : overdue ? 'Atrasada' : 'Pendente'}
                        </span>
                        {high && <span className="inline-flex items-center gap-1 bg-destructive text-destructive-foreground rounded px-1.5 py-0.5 text-[10px] font-semibold"><Flag className="h-3 w-3" /> Alta</span>}
                        {t.due_date && <span className={`text-xs flex items-center gap-1 ${overdue ? 'text-destructive font-medium' : 'text-muted-foreground'}`}><CalendarClock className="h-3 w-3" />{crmDate(t.due_date)}</span>}
                        <span className="text-xs text-muted-foreground">{crmDate(t.completed_at || t.created_date)} · {t.assignee_name || 'Sem responsável'}</span>
                      </div>
                      <h3 className="text-sm font-medium mt-1.5">{t.title}</h3>
                      {(t.description || t.notes) && <p className="text-sm text-muted-foreground whitespace-pre-wrap mt-0.5">{t.description || t.notes}</p>}
                      {t.completed && t.next_step && (
                        <p className="text-xs text-secondary mt-1 flex items-center gap-1">
                          <CalendarCheck className="h-3 w-3" />
                          {t.next_step === 'nova_reuniao' ? 'Nova reunião' : t.next_step === 'aguardando_retorno_cliente' ? 'Aguardando retorno' : t.next_step}
                          {t.next_step_date ? ` · ${crmDate(t.next_step_date)}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          );
        })()}
        {data?.has_more && <p className="text-xs text-muted-foreground">Exibindo as 25 atividades mais recentes; as demais permanecem na aba Tarefas.</p>}
      </div>

      <p className="text-xs text-muted-foreground border-t border-border pt-4">
        Oportunidade criada em {crmDate(opp.created_date)} · {opp.salesperson_name || 'Não informado'}
      </p>
    </section>
  );
}