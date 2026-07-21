import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Shared secret configured on the "Notificar Vendedor - Nova Tarefa Atribuída"
// automation (function_args.secret). Blocks direct/unauthenticated calls to this
// endpoint from outside the automation, since this function is never called by the frontend.
const AUTOMATION_SECRET = "tk_2b8e4d1a6c9f30e7b5d8a1c4f6902e35";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entityId = payload?.event?.entity_id;
    const entityName = payload?.event?.entity_name;
    if (!entityId || entityName !== 'Task') {
      return Response.json({ success: true, skipped: true });
    }

    // Re-fetch the real record instead of trusting the payload's entity data.
    const task = await base44.asServiceRole.entities.Task.get(entityId);
    if (!task || !task.assignee_email) {
      return Response.json({ success: true, skipped: true });
    }

    await base44.asServiceRole.entities.Notification.create({
      user_email: task.assignee_email,
      type: 'system',
      title: 'Nova tarefa atribuída a você',
      message: `A tarefa "${task.title}"${task.client_name ? ` (${task.client_name})` : ''} foi atribuída a você.`,
      link: '/tasks',
      reseller_id: task.reseller_id || null,
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});