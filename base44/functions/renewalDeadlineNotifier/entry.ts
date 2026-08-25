import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // Secret SOMENTE via header (url.searchParams expõe a credencial em logs/proxies).
    const providedSecret = req.headers.get('x-cron-secret');
    const expectedSecret = Deno.env.get('RENEWAL_NOTIFIER_SECRET');
    const secretOk = expectedSecret && providedSecret === expectedSecret;

    if (!secretOk) {
      const user = await base44.auth.me();
      const isAdmin = user && (user.role === 'master' || user.role === 'backoffice');
      if (!isAdmin) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const renewals = await base44.asServiceRole.entities.Renewal.filter({});
    const milestones = [30, 15, 7, 3, 1, 0];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let sent = 0;

    for (const r of renewals) {
      if (["renewed", "lost", "cancelled"].includes(r.status)) continue;
      if (!r.expiry_date || !r.responsible_email) continue;

      const expiry = new Date(r.expiry_date);
      expiry.setHours(0, 0, 0, 0);
      const daysLeft = Math.round((expiry - today) / 86400000);
      if (!milestones.includes(daysLeft)) continue;

      const subject = daysLeft <= 0
        ? `Apólice ${escapeHtml(r.policy_number)} vence HOJE`
        : `Apólice ${escapeHtml(r.policy_number)} vence em ${daysLeft} dia(s)`;

      const body = `
        <p>Olá,</p>
        <p>A apólice <strong>${escapeHtml(r.policy_number)}</strong> do cliente <strong>${escapeHtml(r.client_name || '-')}</strong> (${escapeHtml(r.insurer || '-')} - ${escapeHtml(r.insurance_line || '-')}) vence em <strong>${new Date(r.expiry_date).toLocaleDateString('pt-BR')}</strong>.</p>
        <p>Faltam <strong>${daysLeft}</strong> dia(s) para o vencimento. Entre em contato com o cliente para iniciar a renovação e evitar perda de cobertura.</p>
        <p>Prêmio atual: R$ ${Number(r.premium || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
      `;

      await base44.asServiceRole.integrations.Core.SendEmail({
        to: r.responsible_email,
        subject,
        body,
      });
      sent++;
    }

    return Response.json({ success: true, sent });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});