import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Shared secret configured on the "Notificar Operadores - Nova Cotação Solicitada"
// automation (function_args.secret). Blocks direct/unauthenticated calls to this
// endpoint from outside the automation, since this function is never called by the frontend.
const AUTOMATION_SECRET = "qr_8f3c1a72e5b94d0f8c2a6e1b9d5f0374";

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
    if (!quote || quote.status !== 'aguardando_atribuicao') {
      return Response.json({ success: true, skipped: true });
    }

    const [backoffice, masters] = await Promise.all([
      base44.asServiceRole.entities.User.filter({ role: 'backoffice' }),
      base44.asServiceRole.entities.User.filter({ role: 'master' }),
    ]);
    const operators = [...backoffice, ...masters];

    const salesperson = quote.salesperson_name || quote.salesperson_email || 'um vendedor';
    const title = 'Nova cotação solicitada';
    const message = `Nova cotação solicitada por: ${salesperson}, ramo: ${quote.type || 'a definir'}`;

    await Promise.all(operators.map((op) =>
      base44.asServiceRole.entities.Notification.create({
        user_email: op.email,
        type: 'quote_requested',
        title,
        message,
        link: `/quote-process?id=${entityId}`,
        reseller_id: quote.reseller_id || '',
      })
    ));

    return Response.json({ success: true, notified: operators.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});