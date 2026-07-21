import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'master') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const { password } = await req.json();
    if (!password) return Response.json({ error: 'Senha é obrigatória' }, { status: 400 });

    const settings = await base44.asServiceRole.entities.AppSettings.list();
    const record = settings[0];

    if (!record?.master_password_hash) {
      return Response.json({ isSet: false, valid: false });
    }

    const now = Date.now();
    if (record.password_locked_until && now < new Date(record.password_locked_until).getTime()) {
      const retryAfterSeconds = Math.ceil((new Date(record.password_locked_until).getTime() - now) / 1000);
      return Response.json({ isSet: true, valid: false, locked: true, retry_after_seconds: retryAfterSeconds });
    }

    const hash = await sha256(password);
    const valid = hash === record.master_password_hash;

    if (valid) {
      await base44.asServiceRole.entities.AppSettings.update(record.id, { failed_password_attempts: 0, password_locked_until: '' });
      return Response.json({ isSet: true, valid: true });
    }

    const attempts = (record.failed_password_attempts || 0) + 1;
    const updates = { failed_password_attempts: attempts };
    if (attempts >= MAX_ATTEMPTS) {
      updates.password_locked_until = new Date(now + LOCKOUT_MS).toISOString();
    }
    await base44.asServiceRole.entities.AppSettings.update(record.id, updates);

    return Response.json({ isSet: true, valid: false, locked: attempts >= MAX_ATTEMPTS });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});