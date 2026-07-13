import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// Shared secret configured on the "Notificar Vendedor - Cotação Pronta" automation
// (function_args.secret). Blocks direct/unauthenticated calls to this endpoint from
// outside the automation, since this function is never called by the frontend.
const AUTOMATION_SECRET = "qn_8f3c1a7d9e2b4f6081ac53d7e9f1b2c4";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Never trust the incoming payload's entity data directly (it could be spoofed
    // by an unauthenticated caller). Always re-fetch the real record from the DB
    // using the entity_id reported by the automation event.
    const entityId = payload?.event?.entity_id;
    const entityName = payload?.event?.entity_name;
    if (!entityId || entityName !== 'Quote') {
      return Response.json({ success: true, skipped: true });
    }
    const quote = await base44.asServiceRole.entities.Quote.get(entityId);

    if (!quote || !quote.salesperson_email) {
      return Response.json({ success: true, skipped: true });
    }

    const subject = `Cotação pronta: ${escapeHtml(quote.type || 'Seguro')} - ${escapeHtml(quote.client_name || '')}`;
    const body = `
      <p>Olá,</p>
      <p>A cotação de <strong>${escapeHtml(quote.type || '-')}</strong> para o cliente <strong>${escapeHtml(quote.client_name || '-')}</strong> foi respondida pelo operador e já está disponível.</p>
      <p>Seguradora: ${escapeHtml(quote.insurer || '-')}<br/>
      Prêmio estimado: R$ ${Number(quote.premium_estimate || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
      <p>Acesse a aba "Solicitações de Cotação" no sistema para aprovar ou recusar a proposta.</p>
    `;

    await base44.asServiceRole.integrations.Core.SendEmail({
      to: quote.salesperson_email,
      subject,
      body,
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});