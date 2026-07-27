import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const CONNECTOR_ID = "6a552a4f8f909b8790743aa2";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const checkOnly = !!body.checkOnly;

    let accessToken;
    try {
      ({ accessToken } = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID));
    } catch {
      return Response.json({ error: 'not_connected' }, { status: 401 });
    }
    const authHeader = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };

    if (checkOnly) {
      const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary', { headers: authHeader });
      if (!res.ok) return Response.json({ error: 'not_connected' }, { status: 401 });
      return Response.json({ connected: true });
    }

    // Fetch open renewals owned by this user
    const allRenewals = await base44.entities.Renewal.filter({ responsible_email: user.email });
    const openRenewals = allRenewals.filter(r => !["renewed", "lost", "cancelled"].includes(r.status) && r.expiry_date);

    // Fetch open tasks with a due date, assigned to this user
    const allTasks = await base44.entities.Task.filter({ assignee_email: user.email });
    const openTasks = allTasks.filter(t => !["closed_won", "closed_lost"].includes(t.stage) && t.due_date);

    let created = 0;
    let updated = 0;
    const failed = [];

    for (const task of openTasks) {
      const startDate = task.due_date.slice(0, 10);
      const endDateObj = new Date(startDate + 'T00:00:00Z');
      endDateObj.setDate(endDateObj.getDate() + 1);
      const endDate = endDateObj.toISOString().slice(0, 10);

      const eventBody = {
        summary: `Tarefa: ${task.title}${task.client_name ? ` - ${task.client_name}` : ''}`,
        description: `Prioridade: ${task.priority || '-'}\nProduto: ${task.product || '-'}\n${task.description || ''}`,
        start: { date: startDate },
        end: { date: endDate },
      };

      try {
        if (task.google_event_id) {
          const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${task.google_event_id}`, {
            method: 'PATCH',
            headers: authHeader,
            body: JSON.stringify(eventBody),
          });
          if (res.ok) {
            updated++;
          } else if (res.status === 404) {
            const createRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
              method: 'POST',
              headers: authHeader,
              body: JSON.stringify(eventBody),
            });
            if (createRes.ok) {
              const data = await createRes.json();
              await base44.entities.Task.update(task.id, { google_event_id: data.id });
              created++;
            } else {
              failed.push(task.id);
            }
          } else {
            failed.push(task.id);
          }
        } else {
          const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
            method: 'POST',
            headers: authHeader,
            body: JSON.stringify(eventBody),
          });
          if (res.ok) {
            const data = await res.json();
            await base44.entities.Task.update(task.id, { google_event_id: data.id });
            created++;
          } else {
            failed.push(task.id);
          }
        }
      } catch {
        failed.push(task.id);
      }
    }

    for (const renewal of openRenewals) {
      const startDate = renewal.expiry_date.slice(0, 10);
      const endDateObj = new Date(startDate + 'T00:00:00Z');
      endDateObj.setDate(endDateObj.getDate() + 1);
      const endDate = endDateObj.toISOString().slice(0, 10);

      const eventBody = {
        summary: `Renovação: ${renewal.client_name || 'Cliente'} (${renewal.policy_number || 's/ apólice'})`,
        description: `Seguradora: ${renewal.insurer || '-'}\nPrêmio: R$ ${(renewal.premium || 0).toLocaleString('pt-BR')}\nPrioridade: ${renewal.priority || '-'}`,
        start: { date: startDate },
        end: { date: endDate },
      };

      try {
        if (renewal.google_event_id) {
          const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${renewal.google_event_id}`, {
            method: 'PATCH',
            headers: authHeader,
            body: JSON.stringify(eventBody),
          });
          if (res.ok) {
            updated++;
          } else if (res.status === 404) {
            const createRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
              method: 'POST',
              headers: authHeader,
              body: JSON.stringify(eventBody),
            });
            if (createRes.ok) {
              const data = await createRes.json();
              await base44.entities.Renewal.update(renewal.id, { google_event_id: data.id });
              created++;
            } else {
              failed.push(renewal.id);
            }
          } else {
            failed.push(renewal.id);
          }
        } else {
          const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
            method: 'POST',
            headers: authHeader,
            body: JSON.stringify(eventBody),
          });
          if (res.ok) {
            const data = await res.json();
            await base44.entities.Renewal.update(renewal.id, { google_event_id: data.id });
            created++;
          } else {
            failed.push(renewal.id);
          }
        }
      } catch {
        failed.push(renewal.id);
      }
    }

    return Response.json({ connected: true, created, updated, failed: failed.length, total: openRenewals.length + openTasks.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});