import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Shared secret configured on the automations that call this function
// (function_args.secret). Blocks direct/unauthenticated calls, since this
// function is never called by the frontend.
const AUTOMATION_SECRET = "ru_7f3a1c9e6b2d48f0a5e9c1b7d3f6082a";

const isUrgent = (renewal) => {
  if (!renewal || ["renewed", "lost", "cancelled"].includes(renewal.status)) return false;
  if (renewal.priority === "high") return true;
  if (renewal.expiry_date) {
    const hoursToExpiry = (new Date(renewal.expiry_date) - new Date()) / (1000 * 60 * 60);
    if (hoursToExpiry <= 24) return true;
  }
  return false;
};

const notifyIfNeeded = async (base44, renewal) => {
  if (!renewal.responsible_email || !isUrgent(renewal)) return false;

  const link = `/renewals#${renewal.id}`;
  const recent = await base44.asServiceRole.entities.Notification.filter({ user_email: renewal.responsible_email, link });
  const alreadyNotifiedRecently = recent.some(n => (Date.now() - new Date(n.created_date).getTime()) < 20 * 60 * 60 * 1000);
  if (alreadyNotifiedRecently) return false;

  const reason = renewal.priority === "high" ? "prioridade alta" : "vencimento em menos de 24 horas";
  await base44.asServiceRole.entities.Notification.create({
    user_email: renewal.responsible_email,
    type: "renewal",
    title: `Renovação urgente: ${renewal.client_name || renewal.policy_number || "apólice"}`,
    message: `A renovação da apólice ${renewal.policy_number || "-"} (${renewal.client_name || "-"}) requer atenção imediata: ${reason}.`,
    link,
    reseller_id: renewal.reseller_id || null,
  });
  return true;
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entityId = payload?.event?.entity_id;
    const entityName = payload?.event?.entity_name;

    if (entityId && entityName === "Renewal") {
      // Triggered by a create/update on a specific renewal.
      const renewal = await base44.asServiceRole.entities.Renewal.get(entityId);
      const notified = renewal ? await notifyIfNeeded(base44, renewal) : false;
      return Response.json({ success: true, notified });
    }

    // Triggered by the scheduled sweep: check all open renewals.
    const renewals = await base44.asServiceRole.entities.Renewal.filter({});
    let notified = 0;
    for (const renewal of renewals) {
      if (await notifyIfNeeded(base44, renewal)) notified++;
    }
    return Response.json({ success: true, notified });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});