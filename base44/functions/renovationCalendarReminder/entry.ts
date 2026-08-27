import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

const CONNECTOR_ID = "6a552a4f8f909b8790743aa2";

// Cria um único evento de lembrete no Google Agenda do usuário
// (ou atualiza, se já existir um google_event_id informado).
// Recebe: { title, date (YYYY-MM-DD), time (HH:MM, opcional),
//   description, renovation_id (opcional, vincula o evento ao processo),
//   google_event_id (opcional, para atualizar um evento já criado) }
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const title = (body.title || 'Lembrete Wallerius').toString().trim();
    const date = (body.date || '').toString();
    const time = (body.time || '').toString().trim();
    const description = (body.description || '').toString();
    const existingEventId = body.google_event_id ? String(body.google_event_id) : null;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return Response.json({ error: 'invalid_date' }, { status: 400 });
    }

    let accessToken;
    try {
      ({ accessToken } = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID));
    } catch {
      return Response.json({ error: 'not_connected' }, { status: 401 });
    }
    const authHeader = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };

    // Monta o evento: com horário vira timed; sem horário vira dia inteiro.
    let start, end;
    if (time && /^\d{2}:\d{2}$/.test(time)) {
      const dtStart = new Date(`${date}T${time}:00`);
      const dtEnd = new Date(dtStart.getTime() + 30 * 60 * 1000); // 30 min padrão
      start = { dateTime: dtStart.toISOString(), timeZone: 'America/Sao_Paulo' };
      end = { dateTime: dtEnd.toISOString(), timeZone: 'America/Sao_Paulo' };
    } else {
      const endDateObj = new Date(`${date}T00:00:00Z`);
      endDateObj.setDate(endDateObj.getDate() + 1);
      start = { date };
      end = { date: endDateObj.toISOString().slice(0, 10) };
    }

    const reminder = {
      summary: title,
      description: description || '',
      start,
      end,
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 30 }, { method: 'email', minutes: 60 }] },
    };

    let eventId = existingEventId;
    if (eventId) {
      const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
        method: 'PATCH',
        headers: authHeader,
        body: JSON.stringify(reminder),
      });
      if (res.status === 404) {
        eventId = null; // precisamos recriar
      } else if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return Response.json({ error: 'update_failed', detail: err }, { status: res.status });
      } else {
        const data = await res.json();
        return Response.json({ ok: true, event_id: data.id, html_link: data.htmlLink, updated: true });
      }
    }

    if (!eventId) {
      const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: authHeader,
        body: JSON.stringify(reminder),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return Response.json({ error: 'create_failed', detail: err }, { status: res.status });
      }
      const data = await res.json();
      eventId = data.id;
      return Response.json({ ok: true, event_id: data.id, html_link: data.htmlLink, updated: false });
    }

    return Response.json({ ok: true, event_id: eventId, updated: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}