import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Retorna uma lista enxuta de todos os usuários (email, nome de exibição) para
// montar mapas de nome nas telas de CRM/Tarefas/Dashboard. O papel "master" do
// app não corresponde ao "admin" da plataforma, então base44.entities.User.list()
// falha no cliente com "Permission denied" — esta função usa o service role para
// contornar essa restrição, liberando apenas para quem já é master/backoffice.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!["master", "backoffice"].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const users = await base44.asServiceRole.entities.User.list();
    const list = users.map((u) => ({
      email: u.email,
      full_name: u.full_name,
      display_name: u.display_name,
      nickname: u.nickname,
      role: u.role,
      status: u.status,
    }));
    return Response.json({ users: list });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});