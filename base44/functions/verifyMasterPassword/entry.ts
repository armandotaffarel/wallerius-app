import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { password } = await req.json();
    if (!password) return Response.json({ error: 'Senha é obrigatória' }, { status: 400 });

    const settings = await base44.asServiceRole.entities.AppSettings.list();
    const record = settings[0];

    if (!record?.master_password_hash) {
      return Response.json({ isSet: false, valid: false });
    }

    const hash = await sha256(password);
    const valid = hash === record.master_password_hash;
    return Response.json({ isSet: true, valid });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});