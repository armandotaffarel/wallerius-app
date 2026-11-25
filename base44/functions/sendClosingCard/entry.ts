import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { buildCardVariables, buildWhatsAppLink } from '../../shared/closingCard.ts';

// Destinatário ÚNICO e fixo deste envio de validação do formato do aviso de fechamento.
// O endereço não vem do payload: nenhuma chamada consegue redirecionar este e-mail.
const ALLOWED_RECIPIENT = 'mateusalvessalles@gmail.com';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Somente Master/Admin do escritório disparam o envio de validação.
    const user = await base44.auth.me().catch((e) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'master' && user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const { process_number, quote_id } = payload || {};
    if (!process_number && !quote_id) {
      return Response.json({ error: 'Informe process_number ou quote_id' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const first = (r) => (Array.isArray(r) ? r : (r?.items || []))[0];
    const q = quote_id
      ? await svc.entities.Quote.get(quote_id)
      : first(await svc.entities.Quote.filter({ process_number }, '-created_date', 1));
    if (!q) return Response.json({ error: 'Processo não encontrado' }, { status: 404 });

    let resellerName = null;
    try {
      if (q.reseller_id) {
        const r = await svc.entities.Reseller.get(q.reseller_id);
        resellerName = r?.name || null;
      }
    } catch (_) { /* ignore */ }

    const waLink = await buildWhatsAppLink(base44, q, resellerName);
    const variables = buildCardVariables(q, waLink);

    const res = await svc.integrations.Core.SendEmail({
      to: ALLOWED_RECIPIENT,
      subject: `Fechamento registrado — ${q.process_number || ''}`,
      template_name: 'FechamentoCard',
      variables,
      category: 'transactional',
    });

    if (res?.success === false) {
      return Response.json({ sent_to: [ALLOWED_RECIPIENT], accepted: false, reason: res.reason || res.message || 'envio recusado', process_number: q.process_number }, { status: 502 });
    }

    console.log(`[card fechamento ${q.process_number}] enviado somente para ${ALLOWED_RECIPIENT}`);
    return Response.json({ sent_to: [ALLOWED_RECIPIENT], accepted: true, process_number: q.process_number, preview: variables });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});