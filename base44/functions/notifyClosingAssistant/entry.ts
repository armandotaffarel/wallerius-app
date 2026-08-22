import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Shared secret configured on the automation (function_args.secret).
// Blocks direct/unauthenticated calls to this endpoint from outside the automation.
const AUTOMATION_SECRET = "qa_7a9c3e1b5d8f2a4e6c0b3d7f8a1c5e92";

const brl = (v) => {
  const n = Number(v || 0);
  return isNaN(n) ? String(v ?? '-') : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

function buildSummary(q) {
  const rows = [];
  rows.push(`- Processo: ${q.process_number || '-'}`);
  rows.push(`- Ramo: ${q.type || '-'}`);
  rows.push(`- Cliente: ${q.client_name || '-'}${q.client_cpf_cnpj ? ' (' + q.client_cpf_cnpj + ')' : ''}`);
  rows.push(`- Seguradora: ${q.closed_insurer || q.insurer || '-'}`);
  rows.push(`- Prêmio líquido: ${brl(q.net_premium)}`);
  rows.push(`- Prêmio total: ${brl(q.total_premium)}`);
  if (q.worked_commission) rows.push(`- Comissão trabalhada: ${brl(q.worked_commission)}${q.commission_rate_worked ? ' (' + q.commission_rate_worked + '%)' : ''}`);
  if (q.payment_method) rows.push(`- Pagamento: ${q.payment_method}${q.installments_count ? ' em ' + q.installments_count + 'x' : ''}`);
  if (q.closing_coverage_start) rows.push(`- Início de vigência: ${q.closing_coverage_start}`);
  if (q.effectuated_at) rows.push(`- Efetivado em: ${q.effectuated_at}`);
  rows.push(`- Vendedor: ${q.salesperson_name || '-'}${q.salesperson_email ? ' (' + q.salesperson_email + ')' : ''}`);
  if (q.reseller_id) rows.push(`- Revenda (id): ${q.reseller_id}`);
  if (q.notes) rows.push(`- Observações: ${q.notes}`);
  return `Fechamento registrado no sistema. Segue os dados para registro:\n\n${rows.join('\n')}\n\nPor favor, valide os dados do fechamento e confirme o registro. Verifique campos pendentes (forma de pagamento, parcelas, vigência) e me confirme para eu finalizar o registro na cotação (Quote ${q.id || ''}).`;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entityId = payload?.event?.entity_id;
    const entityName = payload?.event?.entity_name;
    if (!entityId || entityName !== 'Quote') {
      return Response.json({ success: true, skipped: true });
    }

    // Re-fetch the real record instead of trusting the payload's entity data.
    const q = await base44.asServiceRole.entities.Quote.get(entityId);
    if (!q || q.status !== 'negocio_efetivado') {
      return Response.json({ success: true, skipped: true });
    }

    const summary = buildSummary(q);

    // Best-effort: seed an in-app agent conversation for closing_assistant if the
    // backend SDK exposes the agents namespace. Otherwise the notification + deep
    // link (below) is the reliable delivery path.
    let conversationId = null;
    try {
      const agents = base44.asServiceRole?.agents;
      if (agents?.createConversation) {
        const conv = await agents.createConversation({
          agent_name: "closing_assistant",
          metadata: {
            quote_id: q.id,
            process_number: q.process_number || "",
            salesperson_email: q.salesperson_email || "",
            name: `Fechamento ${q.process_number || q.id}`
          }
        });
        conversationId = conv?.id || null;
        if (conv && agents.addMessage) {
          await agents.addMessage(conv, { role: "user", content: summary });
        }
      }
    } catch (_) { /* agents namespace not available on backend — fall back to notification */ }

    // Reliable delivery: in-app notification to the vendedor with a deep link to the
    // assistant page, which auto-seeds the conversation with the closing info on open.
    try {
      if (q.salesperson_email) {
        await base44.asServiceRole.entities.Notification.create({
          user_email: q.salesperson_email,
          type: 'system',
          title: `Fechamento registrado — ${q.process_number || ''}`,
          message: summary.slice(0, 480),
          link: `/closing-assistant?quote_id=${q.id}`,
          reseller_id: q.reseller_id || null
        });
      }
    } catch (_) { /* ignore notification failures */ }

    return Response.json({ success: true, conversation_id: conversationId, process_number: q.process_number });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});