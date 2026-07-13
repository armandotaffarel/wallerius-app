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
    if (user.role !== 'master') return Response.json({ error: 'Apenas o Master pode definir esta senha' }, { status: 403 });

    const { password } = await req.json();
    if (!password || password.length < 4) {
      return Response.json({ error: 'A senha deve ter ao menos 4 caracteres' }, { status: 400 });
    }

    const hash = await sha256(password);
    const settings = await base44.asServiceRole.entities.AppSettings.list();

    if (settings[0]) {
      await base44.asServiceRole.entities.AppSettings.update(settings[0].id, { master_password_hash: hash });
    } else {
      await base44.asServiceRole.entities.AppSettings.create({ master_password_hash: hash });
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});