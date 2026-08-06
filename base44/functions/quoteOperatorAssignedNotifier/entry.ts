import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Shared secret configured on the "Notificar Operador - Cotação Atribuída"
// automation (function_args.secret). Blocks direct/unauthenticated calls to this
// endpoint from outside the automation, since this function is never called by the frontend.
const AUTOMATION_SECRET = "qoa_3b7c9f1a4e6d2c8b5a0f7e3d1c9b4a6e";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entityId = payload?.event?.entity_id;
    const entityName = payload?.event?.entity_name;
    const eventType = payload?.event?.type;
    if (!entityId || entityName !== 'Quote') {
      return Response.json({ success: true, skipped: true });
    }

    // Re-fetch the real record instead of trusting the payload's entity data.
    const quote = await base44.asServiceRole.entities.Quote.get(entityId);
    if (!quote || !quote.operator_email) {
      return Response.json({ success: true, skipped: true });
    }

    // Só dispara quando o operador acabou de ser atribuído (antes não havia ou era outro).
    const oldData = payload?.data && payload?.old_data ? payload.old_data : null;
    const previousOperator = oldData?.operator_email || '';
    const previousStatus = oldData?.status || '';
    const justAssigned =
      previousOperator !== quote.operator_email ||
      (previousStatus !== 'atribuida_operador' && quote.status === 'atribuida_operador');
    if (!justAssigned) {
      return Response.json({ success: true, skipped: true });
    }

    await base44.asServiceRole.entities.Notification.create({
      user_email: quote.operator_email,
      type: 'quote_assigned',
      title: 'Nova cotação atribuída a você',
      message: `O processo nº ${quote.process_number || ''} (${quote.type || 'seguro'}${quote.client_name ? ' — ' + quote.client_name : ''}) foi atribuído a você para cotação.`,
      link: `/quote-process?id=${entityId}`,
      reseller_id: quote.reseller_id || null,
    });

    // Dispara também um e-mail ao operador para garantir o aviso além do painel.
    try {
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: quote.operator_email,
        subject: `Nova cotação atribuída — Processo nº ${quote.process_number || ''}`,
        body: `
          <p>Olá ${quote.operator_name || ''},</p>
          <p>Uma nova cotação foi atribuída a você no painel.</p>
          <p><strong>Processo:</strong> ${quote.process_number || ''}<br/>
             <strong>Ramo:</strong> ${quote.type || 'a definir'}<br/>
             <strong>Cliente:</strong> ${quote.client_name || '-'}</p>
          <p>Acesse o processo pelo painel, no link: /quote-process?id=${entityId}</p>
        `,
      });
    } catch (_) {
      // E-mail é best-effort; a notificação no painel é o canal primário.
    }

    return Response.json({ success: true, notified: quote.operator_email });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});