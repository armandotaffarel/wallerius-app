import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Lista usuários por cargo (role). Usuários comuns só conseguem ler o próprio
// registro via base44.entities.User, então esta função usa o service role para
// permitir que operadores/vendedores vejam colegas ao atribuir responsáveis
// (vendedor, operador, preposto) em processos e cotações.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { role } = await req.json();
    if (!role) return Response.json({ error: 'role obrigatório' }, { status: 400 });

    const users = await base44.asServiceRole.entities.User.filter({ role });
    const list = users.map((u) => ({
      id: u.id,
      email: u.email,
      full_name: u.full_name,
      display_name: u.display_name,
      nickname: u.nickname,
      reseller_id: u.reseller_id,
      status: u.status,
    }));
    return Response.json({ users: list });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});