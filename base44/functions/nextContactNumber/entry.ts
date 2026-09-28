import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Gera um número sequencial único para cada contato realizado, distinto do
// número do processo de cotação. Usa o Counter "crm_contact" via service role
// (a entidade Counter é master-only, então o service role é necessário para
// permitir que vendedores incrementem o contador ao registrar contatos).
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    const name = 'crm_contact';
    const all = await svc.entities.Counter.list({ limit: 1000 });
    let counter = all.items && all.items.find(c => c.name === name);
    if (!counter) {
      counter = await svc.entities.Counter.create({ name, value: 1 });
    } else {
      const next = (counter.value || 0) + 1;
      counter = await svc.entities.Counter.update(counter.id, { value: next });
    }
    const num = counter.value;
    const code = 'C' + String(num).padStart(6, '0');
    return Response.json({ contact_number: num, contact_code: code });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}