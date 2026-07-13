import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Shared secret configured on the "Notificar Vendedor - Nova Cotação Atribuída"
// automation (function_args.secret). Blocks direct/unauthenticated calls to this
// endpoint from outside the automation, since this function is never called by the frontend.
const AUTOMATION_SECRET = "qa_5d2e91b4c7a03f6e8b1d4c9a2f7e0561";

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
    const quote = await base44.asServiceRole.entities.Quote.get(entityId);
    if (!quote || !quote.salesperson_email || quote.status !== 'enviada_vendedor') {
      return Response.json({ success: true, skipped: true });
    }

    await base44.asServiceRole.entities.Notification.create({
      user_email: quote.salesperson_email,
      type: 'quote_assigned',
      title: 'Nova cotação atribuída a você',
      message: `A cotação de ${quote.type || 'seguro'} para ${quote.client_name || 'o cliente'} foi enviada para você. Acesse o processo para dar continuidade.`,
      link: '/quotes',
      reseller_id: quote.reseller_id || null,
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});