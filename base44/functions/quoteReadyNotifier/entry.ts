import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    let quote = payload.data;
    if (payload.payload_too_large) {
      quote = await base44.asServiceRole.entities.Quote.get(payload.event.entity_id);
    }

    if (!quote || !quote.salesperson_email) {
      return Response.json({ success: true, skipped: true });
    }

    const subject = `Cotação pronta: ${quote.type || 'Seguro'} - ${quote.client_name || ''}`;
    const body = `
      <p>Olá,</p>
      <p>A cotação de <strong>${quote.type || '-'}</strong> para o cliente <strong>${quote.client_name || '-'}</strong> foi respondida pelo operador e já está disponível.</p>
      <p>Seguradora: ${quote.insurer || '-'}<br/>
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