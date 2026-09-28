import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Registra uma exclusão no ExclusionLog (visível somente ao Master) com a
// identidade do usuário que a realizou. O ExclusionLog tem RLS master-only
// para create, então usamos asServiceRole para permitir que vendedores/
// operadores registrem suas exclusões (ex.: tarefas do CRM) sem expor o log.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { entity_type, entity_id, record_label, previous_values } = body || {};
    if (!entity_type || !entity_id) {
      return Response.json({ error: 'entity_type e entity_id são obrigatórios' }, { status: 400 });
    }

    await base44.asServiceRole.entities.ExclusionLog.create({
      entity_type,
      entity_id,
      record_label: record_label || '',
      previous_values: previous_values || {},
      deleted_by_email: user.email || '',
      deleted_by_name: user.full_name || user.nickname || '',
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}