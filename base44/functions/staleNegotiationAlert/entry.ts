import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const BR_OFFSET_MS = 3 * 60 * 60 * 1000;
const STALE_DAYS = 7;
const RULE_TYPE = 'negociacao_parada_7d';

// Estágios de negociação em andamento (exclui lead/lead_identificado = prospecção inicial).
const ACTIVE_STAGES = new Set([
  'contact', 'proposal', 'negotiation', 'renewal',
  'contato_efetivo', 'diagnostico_risco',
  'aguardando_dados', 'pronto_para_cotar', 'em_cotacao',
  'proposta_apresentada', 'negociacao', 'emissao',
]);

function brasiliaNow(nowMs = Date.now()) {
  return new Date(nowMs - BR_OFFSET_MS);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['master', 'admin'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const dryRun = payload?.args?.dry_run === true;

    const nowMs = Date.now();
    const br = brasiliaNow(nowMs);
    const periodKey = `${br.getUTCFullYear()}-${String(br.getUTCMonth() + 1).padStart(2, '0')}`;
    const staleMs = nowMs - STALE_DAYS * 86400000;

    // Negociações (CRMOpportunity) em estágios ativos.
    const opps = await base44.asServiceRole.entities.CRMOpportunity.filter({});
    const stale = (opps || []).filter((o) => {
      if (!ACTIVE_STAGES.has(o.stage)) return false;
      const ref = o.last_movement_at || o.updated_date || o.created_date;
      const t = ref ? new Date(ref).getTime() : 0;
      return t <= staleMs; // sem movimentação de BoardStage há mais de 7 dias (ou nunca)
    });

    // Dedup: alertas já gerados para esta regra neste mês.
    const existing = await base44.asServiceRole.entities.SalesAlert.filter({
      rule_type: RULE_TYPE,
      period_key: periodKey,
    });
    const existingKeys = new Set((existing || []).map((a) => a.dedup_key));

    const candidates = [];
    for (const o of stale) {
      const vendedorEmail = o.salesperson_email;
      if (!vendedorEmail) continue;
      const dedupKey = `${RULE_TYPE}_${o.id}_${periodKey}`;
      if (existingKeys.has(dedupKey)) continue;
      const ref = o.last_movement_at || o.updated_date || o.created_date;
      const days = ref ? Math.floor((nowMs - new Date(ref).getTime()) / 86400000) : null;
      candidates.push({
        id: o.id,
        process_number: o.process_number || '',
        client_name: o.client_name || '',
        stage: o.stage,
        vendedor_email: vendedorEmail,
        vendedor_name: o.salesperson_name || '',
        days_stale: days,
        dedup_key: dedupKey,
        quotation_id: o.quotation_id || '',
      });
    }

    // Mais parados primeiro. A análise via IA (persona do renewal_task_assistant)
    // é limitada por execução para controlar créditos; os demais usam template.
    candidates.sort((a, b) => (b.days_stale ?? 0) - (a.days_stale ?? 0));
    const ASSISTANT_CAP = 15;
    const max = Number(payload?.args?.max) || 0;
    if (max > 0) candidates.length = Math.min(candidates.length, max);

    let alerts_created = 0;
    let llm_analyses = 0;
    const llm_errors = [];

    if (!dryRun) {
      for (let idx = 0; idx < candidates.length; idx++) {
        const c = candidates[idx];
        const stageLabel = c.stage || '—';
        const daysLabel = c.days_stale != null ? `${c.days_stale} dia(s)` : 'desde a criação';
        const baseMsg = `A negociação ${c.process_number ? `nº ${c.process_number} ` : ''}do cliente ${c.client_name || '—'} (etapa: ${stageLabel}) está sem movimentação de BoardStage há ${daysLabel}.`;

        // Aciona a análise do caso via renewal_task_assistant (persona) para os
        // mais parados. O agente conversacional não roda server-side, então
        // usamos o InvokeLLM com sua persona para gerar a sugestão que vai no alerta.
        let suggestion = '';
        if (idx < ASSISTANT_CAP) {
          try {
            const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
              prompt: `Você é o Assistente de Renovações e Follow-up da Wallerius App. Analise esta negociação parada no CRM e sugira UMA ação de follow-up concreta e específica para o vendedor, em português, em até 2 frases. Não use travessões (—).\n- Cliente: ${c.client_name || '—'}\n- Processo CRM: ${c.process_number || '—'}\n- Etapa atual: ${c.stage}\n- Sem movimentação de BoardStage há ${daysLabel}\n- Vendedor: ${c.vendedor_name || c.vendedor_email}\nResponda apenas com a sugestão de ação.`,
            });
            suggestion = String(llm?.response || llm?.text || llm || '').trim();
            llm_analyses++;
          } catch (e) {
            llm_errors.push(`${c.id}: ${e.message || e}`);
          }
        }

        const message = suggestion
          ? `${baseMsg}\n\nSugestão do Assistente de Renovações: ${suggestion}\n\nAbra o Assistente no Dashboard para um plano completo de follow-up.`
          : `${baseMsg} Sugestão de follow-up: retome o contato com o cliente, verifique pendências e atualize a etapa no CRM. O Assistente de Renovações pode ajudar — abra-o no Dashboard.`;

        try {
          await base44.asServiceRole.entities.SalesAlert.create({
            rule_type: RULE_TYPE,
            rule_label: 'Negociação parada há 7+ dias',
            message,
            alert_kind: 'aviso',
            requires_response: false,
            priority: 'alta',
            category: 'operacional',
            context_label: `${c.client_name || 'Negociação'} — ${c.process_number || 'sem nº'}`,
            context_link: '/crm',
            vendedor_email: c.vendedor_email,
            vendedor_name: c.vendedor_name,
            status: 'aberto',
            raised_at: new Date().toISOString(),
            dedup_key: c.dedup_key,
            period_key: periodKey,
            is_manual: false,
          });
          alerts_created++;
          existingKeys.add(c.dedup_key);
        } catch (_) { /* falha isolada por alerta não bloqueia o resto */ }
      }
    }

    return Response.json({
      success: true,
      dry_run: dryRun,
      period: periodKey,
      total_opps: (opps || []).length,
      stale_found: stale.length,
      candidates: candidates.map((c) => ({ client: c.client_name, process: c.process_number, stage: c.stage, days: c.days_stale, vendedor: c.vendedor_name || c.vendedor_email })),
      alerts_created,
      llm_analyses,
      llm_errors: llm_errors.slice(0, 5),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}