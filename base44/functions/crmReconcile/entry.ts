import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Conciliação entre os módulos antigos (Quote) e o novo CRM (CRMOpportunity).
// Gera um relatório diagnóstico (somente leitura) com divergências de vínculo e
// etapa, permitindo ao master revisar e corrigir manualmente.

const QUOTE_STATUS_TO_CRM_STAGE: Record<string, string> = {
  cadastrando: 'em_cotacao',
  aguardando_atribuicao: 'em_cotacao',
  atribuida_operador: 'em_cotacao',
  em_cotacao: 'em_cotacao',
  em_negociacao_seguradora: 'em_cotacao',
  pendencia_informacoes: 'em_cotacao',
  pronta_enviar_vendedor: 'proposta_apresentada',
  enviada_vendedor: 'proposta_apresentada',
  proposta_apresentada: 'proposta_apresentada',
  em_negociacao: 'negociacao',
  revisao_solicitada: 'negociacao',
  negociacao_fechada: 'negociacao',
  dados_fechamento_pendente: 'negociacao',
  aguardando_transmissao: 'emissao',
  atribuida_transmissao: 'emissao',
  em_transmissao: 'emissao',
  pendencia_transmissao: 'emissao',
  transmitida: 'emissao',
  apolice_emitida: 'emissao',
  negocio_efetivado: 'emissao',
  negocio_perdido: 'perdido',
  cancelada: 'perdido',
};

const ADVANCED_STAGES = new Set([
  'pronto_para_cotar', 'em_cotacao', 'proposta_apresentada', 'negociacao', 'emissao',
  'proposal', 'negotiation', 'won',
]);

const OPEN_QUOTE_STATUSES = new Set([
  'cadastrando', 'aguardando_atribuicao', 'atribuida_operador', 'em_cotacao',
  'em_negociacao_seguradora', 'pendencia_informacoes', 'pronta_enviar_vendedor',
  'enviada_vendedor', 'proposta_apresentada', 'em_negociacao', 'revisao_solicitada',
  'negociacao_fechada', 'dados_fechamento_pendente', 'aguardando_transmissao',
  'atribuida_transmissao', 'em_transmissao', 'pendencia_transmissao', 'transmitida',
]);

const normalizeStage = (stage: string) => {
  const legacy: Record<string, string> = {
    lead: 'lead_identificado', contact: 'contato_efetivo', proposal: 'proposta_apresentada',
    negotiation: 'negociacao', won: 'emissao', lost: 'perdido', renewal: 'aguardando_dados',
  };
  return legacy[stage] || stage || 'lead_identificado';
};

export default async function(req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const isMasterOrAdmin = user.role === 'master' || user.role === 'admin';
    // Vendedores também acessam, mas veem apenas os próprios registros.
    if (!isMasterOrAdmin && user.role !== 'vendedor') {
      return Response.json({ error: 'Acesso negado' }, { status: 403 });
    }

    const svc = base44.asServiceRole;
    const [oppsAll, quotesAll] = await Promise.all([
      svc.entities.CRMOpportunity.list('-updated_date', 1000).catch(() => []),
      svc.entities.Quote.list('-updated_date', 3000).catch(() => []),
    ]);

    // Vendedor: filtra para ver apenas os próprios registros (por e-mail).
    const opps = isMasterOrAdmin ? oppsAll : (oppsAll as any[]).filter((o: any) => o.salesperson_email === user.email);
    const quotes = isMasterOrAdmin ? quotesAll : (quotesAll as any[]).filter((q: any) => q.salesperson_email === user.email);

    const oppMap = new Map(opps.map((o: any) => [o.id, o]));
    const quotesByOpp = new Map<string, any[]>();
    for (const q of quotes) {
      if (q.opportunity_id) {
        const arr = quotesByOpp.get(q.opportunity_id) || [];
        arr.push(q);
        quotesByOpp.set(q.opportunity_id, arr);
      }
    }

    const orphan_quotes: any[] = [];
    const opps_no_quote: any[] = [];
    const divergent_stage: any[] = [];
    const duplicate_quotes: any[] = [];

    for (const q of quotes) {
      if (q.opportunity_id && !oppMap.has(q.opportunity_id)) {
        orphan_quotes.push({ quote_id: q.id, process_number: q.process_number, opportunity_id: q.opportunity_id, client_name: q.client_name, status: q.status });
      }
    }

    for (const o of opps) {
      const linked = quotesByOpp.get(o.id) || [];
      const openLinked = linked.filter((q: any) => OPEN_QUOTE_STATUSES.has(q.status));
      if (ADVANCED_STAGES.has(o.stage) && linked.length === 0) {
        opps_no_quote.push({ opportunity_id: o.id, client_name: o.client_name, stage: o.stage, salesperson_name: o.salesperson_name });
      }
      if (linked.length > 1 && openLinked.length > 1) {
        duplicate_quotes.push({ opportunity_id: o.id, client_name: o.client_name, open_count: openLinked.length, process_numbers: openLinked.map((q: any) => q.process_number) });
      }
      if (linked.length && o.quotation_status) {
        const latest = linked.sort((a: any, b: any) => new Date(b.updated_date || 0).getTime() - new Date(a.updated_date || 0).getTime())[0];
        const expected = QUOTE_STATUS_TO_CRM_STAGE[latest.status] || 'em_cotacao';
        if (normalizeStage(o.stage) !== expected && o.stage !== latest.status) {
          divergent_stage.push({ opportunity_id: o.id, client_name: o.client_name, opp_stage: o.stage, expected_stage: expected, quote_status: latest.status, process_number: latest.process_number });
        }
      }
    }

    // Não retorna fechamentos externos nem os inclui nas divergências do vendedor.
    const closed_no_opp = isMasterOrAdmin ? quotes
      .filter((q: any) => q.status === 'negocio_efetivado' && !q.opportunity_id)
      .map((q: any) => ({ quote_id: q.id, process_number: q.process_number, client_name: q.client_name, salesperson_name: q.salesperson_name, link: `/quote-process?id=${q.id}` }))
      .slice(0, 200) : [];

    const total = orphan_quotes.length + opps_no_quote.length + closed_no_opp.length + divergent_stage.length + duplicate_quotes.length;

    return Response.json({
      status: 'success',
      summary: {
        total_opps: opps.length,
        total_quotes: quotes.length,
        linked_quotes: quotes.filter((q: any) => q.opportunity_id).length,
        divergences: total,
      },
      orphan_quotes,
      opps_no_quote,
      closed_no_opp,
      divergent_stage,
      duplicate_quotes,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}