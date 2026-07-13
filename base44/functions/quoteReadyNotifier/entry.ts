import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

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