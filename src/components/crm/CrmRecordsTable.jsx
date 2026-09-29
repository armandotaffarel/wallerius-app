import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import useCrmRecords from '@/hooks/useCrmRecords';
import useCrmPipelineSummary from '@/hooks/useCrmPipelineSummary';
import CrmListFooter from '@/components/crm/CrmListFooter';
import CrmSituationBadge from '@/components/crm/CrmSituationBadge';
import CrmKpiCard from '@/components/crm/CrmKpiCard';
import PeriodFilter from '@/components/shared/PeriodFilter';
import EncerrarContatoDialog from '@/components/crm/EncerrarContatoDialog';
import { crmScope, combineCrmQuery, situationQueries, situationOf, situationLabels, productLabels, originLabels, resultLabels, crmDate, crmMoney } from '@/lib/crmWorkspace';
import { normalizeStage, stageLabel, stageColor, quoteStatusLabel, quoteStatusColor } from '@/lib/crmStageMap';
import { pipelineTotal } from '@/lib/crmPipeline';
import { getPeriodRange } from '@/lib/periodPresets';

const FILTERS = [
  { key: 'all', label: 'Todos', query: { stage: { $nin: ['perdido', 'lost', 'won', 'emissao'] } } },
  { key: 'andamento', label: situationLabels.andamento, query: situationQueries.andamento },
  { key: 'fechamento_parcial', label: situationLabels.fechamento_parcial, query: situationQueries.fechamento_parcial },
  { key: 'fechado', label: situationLabels.fechado, query: situationQueries.fechado },
  { key: 'encerrado', label: situationLabels.encerrado, query: situationQueries.encerrado },
];

export default function CrmRecordsTable({ user, seller, search, onOpen, onQuote }) {
  const [status, setStatus] = useState('all');
  const [period, setPeriod] = useState('all');
  const [custom, setCustom] = useState({ start: '', end: '' });
  const [encerrarOpp, setEncerrarOpp] = useState(null);
  const queryClient = useQueryClient();
  const scope = crmScope(user, seller, search);
  // Filtro de data aplica-se à criação do registro (created_date), igual ao Pipeline.
  const range = period === 'custom' && custom.start && custom.end
    ? { start: new Date(`${custom.start}T00:00:00`), end: new Date(`${custom.end}T23:59:59.999`) }
    : getPeriodRange(period, custom);
  const dateQuery = range ? { created_date: { $gte: range.start.toISOString(), $lte: range.end.toISOString() } } : {};
  const scopedQuery = combineCrmQuery(scope, dateQuery);
  const data = useCrmRecords(combineCrmQuery(scopedQuery, FILTERS.find(f => f.key === status).query));

  // KPIs do Pipeline no mesmo escopo+período (indicadores comerciais na primeira tela).
  const summary = useCrmPipelineSummary(scopedQuery);
  const rows = summary.data?.rows || [];
  const active = pipelineTotal(rows.filter(r => !['emissao', 'perdido'].includes(normalizeStage(r.stage))));
  const ready = pipelineTotal(rows, ['pronto_para_cotar']);
  const quoting = pipelineTotal(rows, ['em_cotacao']);
  const presented = pipelineTotal(rows, ['proposta_apresentada', 'negociacao']);
  const kpiVal = (v) => summary.isPending ? '…' : String(v);

  // Contagens para os badges dos filtros
  const counts = useQuery({
    queryKey: ['crm-situation-counts', scopedQuery],
    queryFn: async () => {
      const [all, andamento, parcial, fechado, encerrado] = await Promise.all([
        base44.entities.CRMOpportunity.count(combineCrmQuery(scopedQuery, { stage: { $nin: ['perdido', 'lost', 'won', 'emissao'] } })),
        base44.entities.CRMOpportunity.count(combineCrmQuery(scopedQuery, situationQueries.andamento)),
        base44.entities.CRMOpportunity.count(combineCrmQuery(scopedQuery, situationQueries.fechamento_parcial)),
        base44.entities.CRMOpportunity.count(combineCrmQuery(scopedQuery, situationQueries.fechado)),
        base44.entities.CRMOpportunity.count(combineCrmQuery(scopedQuery, situationQueries.encerrado)),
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
      {/* Indicadores do Pipeline no mesmo escopo/periodo da tabela */}
      {summary.error ? (
        <p role="alert" className="text-destructive text-sm">Não foi possível carregar os indicadores. <button className="underline" onClick={() => summary.refetch()}>Tentar novamente</button></p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <CrmKpiCard label="Pipeline potencial" value={summary.isPending ? '…' : crmMoney(active.premium)} sub={`${kpiVal(active.count)} oportunidades`} tone="blue" />
          <CrmKpiCard label="Sem movimento" value={kpiVal(summary.data?.stale)} sub="há mais de 7 dias" tone="orange" />
          <CrmKpiCard label="Prontas para cotar" value={kpiVal(ready.count)} sub="dados completos" tone="purple" />
          <CrmKpiCard label="Em cotação" value={kpiVal(quoting.count)} sub={`${crmMoney(quoting.premium)} potenciais`} tone="blue" />
          <CrmKpiCard label="Propostas apresentadas" value={kpiVal(presented.count)} sub={`${crmMoney(presented.premium)} potenciais`} tone="green" />
        </div>
      )}

      {/* Filtro de período + situação */}
      <div className="flex flex-col gap-3">
        <PeriodFilter value={period} onChange={setPeriod} customRange={custom} onCustomRangeChange={setCustom} />
        <div className="flex gap-2 flex-wrap" aria-label="Situação dos registros">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setStatus(f.key)}
            aria-pressed={status === f.key}
            className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              status === f.key
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:bg-muted/40'
            }`}
          >
            {f.label}
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${status === f.key ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              {counts.isPending ? '…' : countMap[f.key] ?? 0}
            </span>
          </button>
        ))}
        </div>
      </div>

      {/* Tabela de registros */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-sm">
            <thead className="bg-muted/30">
              <tr>
                {['Cliente / Oportunidade', 'Ramos / Origem', 'Etapa', 'Situação', 'Último registro', 'Ações'].map(h => (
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
                      {o.process_number && <p className="text-[11px] text-primary mt-0.5 font-medium">Nº {o.process_number}</p>}
                      <p className="text-xs text-muted-foreground mt-0.5">{[o.city, o.state].filter(Boolean).join(' / ') || 'Local não informado'}</p>
                    </td>
                    {/* RAMOS / ORIGEM */}
                    <td className="px-5 py-4 align-top">
                      <p>{o.ramo || productLabels[o.product] || 'A identificar'}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{originLabels[o.origin] || o.prospection_agent_name || 'Origem não informada'}</p>
                    </td>
                    {/* ETAPA DO FUNIL */}
                    <td className="px-5 py-4 align-top">
                      <span className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: stageColor(o.stage) }}>
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: stageColor(o.stage) }} />
                        {stageLabel(o.stage)}
                      </span>
                      {o.quotation_id && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: quoteStatusColor(o.quotation_status) }} />
                          {quoteStatusLabel(o.quotation_status)}
                        </div>
                      )}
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
                        <Button size="sm" variant="outline" onClick={() => onOpen(o)}>Abrir processo</Button>
                        {!o.quotation_id && <Button size="sm" variant="outline" onClick={() => onQuote(o)}>Abrir cotação</Button>}
                        <Button size="sm" variant="outline" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setEncerrarOpp(o)}>Encerrar contato</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!data.loading && !data.error && !data.rows.length && (
                <tr><td colSpan={6} className="p-10 text-center text-muted-foreground">Nenhum registro neste filtro.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <CrmListFooter data={data} />
      </div>

      <EncerrarContatoDialog
        open={!!encerrarOpp}
        onOpenChange={(o) => !o && setEncerrarOpp(null)}
        opp={encerrarOpp}
        user={user}
        onReload={() => {
          queryClient.invalidateQueries({ queryKey: ['crm-records'] });
          queryClient.invalidateQueries({ queryKey: ['crm-situation-counts'] });
          queryClient.invalidateQueries({ queryKey: ['crm-pipeline-summary'] });
        }}
      />
    </section>
  );
}