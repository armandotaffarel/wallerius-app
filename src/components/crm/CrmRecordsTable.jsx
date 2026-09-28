import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import useCrmRecords from '@/hooks/useCrmRecords';
import CrmListFooter from '@/components/crm/CrmListFooter';
import CrmSituationBadge from '@/components/crm/CrmSituationBadge';
import { crmScope, combineCrmQuery, situationQueries, situationOf, situationLabels, productLabels, originLabels, resultLabels, crmDate } from '@/lib/crmWorkspace';

const FILTERS = [
  { key: 'all', label: 'Todos', query: {} },
  { key: 'andamento', label: situationLabels.andamento, query: situationQueries.andamento },
  { key: 'fechamento_parcial', label: situationLabels.fechamento_parcial, query: situationQueries.fechamento_parcial },
  { key: 'fechado', label: situationLabels.fechado, query: situationQueries.fechado },
  { key: 'encerrado', label: situationLabels.encerrado, query: situationQueries.encerrado },
];

export default function CrmRecordsTable({ user, seller, search, onOpen, onQuote }) {
  const [status, setStatus] = useState('all');
  const scope = crmScope(user, seller, search);
  const data = useCrmRecords(combineCrmQuery(scope, FILTERS.find(f => f.key === status).query));

  // Contagens para os badges dos filtros
  const counts = useQuery({
    queryKey: ['crm-situation-counts', scope],
    queryFn: async () => {
      const [all, andamento, parcial, fechado, encerrado] = await Promise.all([
        base44.entities.CRMOpportunity.count(combineCrmQuery(scope, {})),
        base44.entities.CRMOpportunity.count(combineCrmQuery(scope, situationQueries.andamento)),
        base44.entities.CRMOpportunity.count(combineCrmQuery(scope, situationQueries.fechamento_parcial)),
        base44.entities.CRMOpportunity.count(combineCrmQuery(scope, situationQueries.fechado)),
        base44.entities.CRMOpportunity.count(combineCrmQuery(scope, situationQueries.encerrado)),
      ]);
      return { all, andamento, parcial, fechado, encerrado };
    },
  });
  const c = counts.data || {};
  const countMap = { all: c.all, andamento: c.andamento, fechamento_parcial: c.parcial, fechado: c.fechado, encerrado: c.encerrado };

  const lastRecord = (o) => {
    const history = o.contact_history || [];
    if (history.length) {
      const last = history[history.length - 1];
      return { desc: resultLabels[last.result] || 'Contato registrado', date: last.date, user: last.user_name };
    }
    return { desc: o.last_contact ? 'Contato registrado' : 'Sem registros', date: o.last_contact || o.updated_date, user: o.salesperson_name };
  };

  return (
    <section className="space-y-4">
      {/* Filtros por situação com contagem */}
      <div className="flex gap-2 flex-wrap" aria-label="Situação dos registros">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setStatus(f.key)}
            aria-pressed={status === f.key}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              status === f.key
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:bg-muted/40'
            }`}
          >
            {f.label}
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${status === f.key ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              {counts.isPending ? '…' : countMap[f.key] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {/* Tabela de registros */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-muted/30">
              <tr>
                {['Cliente / Oportunidade', 'Ramos / Origem', 'Situação', 'Último registro', 'Ações'].map(h => (
                  <th key={h} className="px-5 py-3 text-left text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map(o => {
                const sit = situationOf(o);
                const last = lastRecord(o);
                return (
                  <tr key={o.id} data-crm-record={o.id} className="border-t border-border/60 hover:bg-muted/20">
                    {/* CLIENTE / OPORTUNIDADE */}
                    <td className="px-5 py-4 align-top">
                      <p className="font-medium">{o.client_name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{[o.city, o.state].filter(Boolean).join(' / ') || 'Local não informado'}</p>
                    </td>
                    {/* RAMOS / ORIGEM */}
                    <td className="px-5 py-4 align-top">
                      <p>{o.ramo || productLabels[o.product] || 'A identificar'}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{originLabels[o.origin] || o.prospection_agent_name || 'Origem não informada'}</p>
                    </td>
                    {/* SITUAÇÃO */}
                    <td className="px-5 py-4 align-top">
                      <CrmSituationBadge situation={sit} />
                      <p className="text-xs text-muted-foreground mt-2">{resultLabels[o.contact_result] || 'Contato a classificar'}</p>
                    </td>
                    {/* ÚLTIMO REGISTRO */}
                    <td className="px-5 py-4 align-top">
                      <p className="text-sm">{last.desc}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{crmDate(last.date)}{last.user ? ` — ${last.user}` : ''}</p>
                    </td>
                    {/* AÇÕES */}
                    <td className="px-5 py-4 align-top">
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => onOpen(o)}>Abrir histórico</Button>
                        {o.quotation_id ? (
                          <Button size="sm" variant="outline" asChild>
                            <Link to={`/quote-process?id=${o.quotation_id}`}>Fechamento</Link>
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => onQuote(o)}>Fechamento</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!data.loading && !data.error && !data.rows.length && (
                <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">Nenhum registro neste filtro.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <CrmListFooter data={data} />
      </div>
    </section>
  );
}