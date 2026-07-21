import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Shared secret configured on the "Renovação via Google Calendar" automation (function_args.secret).
// Blocks direct/unauthenticated calls to this endpoint from outside the automation.
const AUTOMATION_SECRET = "gc_9f3d81ab2e6740c1a95df02b6e8c1734";

Deno.serve(async (req) => {
  try {
    const body = await req.json();
    if (body?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const base44 = createClientFromRequest(req);
    const state = body?.data?._provider_meta?.['x-goog-resource-state'];
    if (state === 'sync') return Response.json({ status: 'sync_ack' });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googlecalendar');
    const authHeader = { Authorization: `Bearer ${accessToken}` };

    const existingSync = await base44.asServiceRole.entities.SyncState.list();
    const syncRecord = existingSync.length > 0 ? existingSync[0] : null;

    let url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=100';
    if (syncRecord?.sync_token) {
      url += `&syncToken=${syncRecord.sync_token}`;
    } else {
      url += '&timeMin=' + new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    }

    let res = await fetch(url, { headers: authHeader });
    if (res.status === 410) {
      url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=100'
        + '&timeMin=' + new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      res = await fetch(url, { headers: authHeader });
    }
    if (!res.ok) return Response.json({ status: 'api_error' });

    const allItems = [];
    let pageData = await res.json();
    let newSyncToken = null;
    while (true) {
      allItems.push(...(pageData.items || []));
      if (pageData.nextSyncToken) newSyncToken = pageData.nextSyncToken;
      if (!pageData.nextPageToken) break;
      const nextRes = await fetch(url + `&pageToken=${pageData.nextPageToken}`, { headers: authHeader });
      if (!nextRes.ok) break;
      pageData = await nextRes.json();
    }

    let created = 0;
    let updated = 0;

    for (const event of allItems) {
      if (!event.id) continue;

      if (event.status === 'cancelled') {
        const matches = await base44.asServiceRole.entities.Renewal.filter({ google_event_id: event.id });
        for (const m of matches) {
          await base44.asServiceRole.entities.Renewal.update(m.id, { status: 'cancelled' });
        }
        continue;
      }

      const expiryDate = event.start?.dateTime || event.start?.date;
      if (!expiryDate) continue;

      const renewalData = {
        google_event_id: event.id,
        client_name: event.summary || 'Evento sem título',
        expiry_date: expiryDate,
        notes: event.description || '',
        status: 'pending',
      };

      const matches = await base44.asServiceRole.entities.Renewal.filter({ google_event_id: event.id });
      if (matches.length > 0) {
        await base44.asServiceRole.entities.Renewal.update(matches[0].id, renewalData);
        updated++;
      } else {
        await base44.asServiceRole.entities.Renewal.create({
          policy_id: event.id,
          ...renewalData,
        });
        created++;
      }
    }

    if (newSyncToken) {
      if (syncRecord) {
        await base44.asServiceRole.entities.SyncState.update(syncRecord.id, { sync_token: newSyncToken });
      } else {
        await base44.asServiceRole.entities.SyncState.create({ sync_token: newSyncToken });
      }
    }

    return Response.json({ status: 'ok', created, updated, total: allItems.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});