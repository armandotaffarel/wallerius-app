import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Shared secret configured on the "Notificar Vendedor - Cotação Urgente Atribuída"
// automation (function_args.secret). Blocks direct/unauthenticated calls to this
// endpoint from outside the automation, since this function is never called by the frontend.
const AUTOMATION_SECRET = "uq_7a1f39c8e5b04d6a9c2e8f1b3d5a7069";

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
    if (!quote || quote.priority !== 'urgente' || !quote.salesperson_email) {
      return Response.json({ success: true, skipped: true });
    }

    await base44.asServiceRole.entities.Notification.create({
      user_email: quote.salesperson_email,
      type: 'quote_assigned',
      title: 'Cotação urgente atribuída a você',
      message: `A cotação urgente de ${quote.type || 'seguro'} para ${quote.client_name || 'o cliente'} foi atribuída a você. Acesse o processo o quanto antes.`,
      link: `/quote-process?id=${entityId}`,
      reseller_id: quote.reseller_id || null,
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});