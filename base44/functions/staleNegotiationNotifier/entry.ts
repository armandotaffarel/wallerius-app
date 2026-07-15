import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'master') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const svc = base44.asServiceRole;
    const staleQuotes = await svc.entities.Quote.filter({ status: 'em_negociacao' });

    const now = Date.now();
    let notified = 0;

    for (const quote of staleQuotes) {
      const lastUpdated = new Date(quote.updated_date).getTime();
      if (now - lastUpdated < FIVE_DAYS_MS) continue;
      if (!quote.salesperson_email) continue;

      const recentNotifications = await svc.entities.Notification.filter({
        user_email: quote.salesperson_email,
        link: `/quote-process?id=${quote.id}`,
        type: 'followup',
      }, '-created_date', 1);

      if (recentNotifications[0] && (now - new Date(recentNotifications[0].created_date).getTime()) < ONE_DAY_MS) {
        continue;
      }

      const days = Math.floor((now - lastUpdated) / ONE_DAY_MS);
      await svc.entities.Notification.create({
        user_email: quote.salesperson_email,
        type: 'followup',
        title: 'Negociação parada',
        message: `O processo nº ${quote.process_number} (${quote.client_name || '-'}) está em negociação há ${days} dia(s) sem atualização.`,
        link: `/quote-process?id=${quote.id}`,
        reseller_id: quote.reseller_id || '',
      });
      notified++;
    }

    return Response.json({ success: true, checked: staleQuotes.length, notified });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});