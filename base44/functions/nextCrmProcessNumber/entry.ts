import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Gera um número sequencial único para cada processo do CRM (CRMOpportunity),
// distinto do número do processo de cotação (Quote). Usa o Counter
// "crm_process_number" via service role (a entidade Counter é master-only,
// então o service role é necessário para permitir que vendedores obtenham o
// próximo número ao criar oportunidades).
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    const name = 'crm_process_number';
    // Localiza o contador pelo nome (precisamos apenas do id; o valor lido aqui
    // pode estar stale devido a atraso de réplica, por isso não usamos
    // read-modify-write — o incremento é atômico via $inc abaixo).
    const found = await svc.entities.Counter.filter({ name }, { limit: 1 });
    let counter = found.items && found.items[0];
    if (!counter) {
      // Primeira chamada: cria o contador já valendo 1.
      counter = await svc.entities.Counter.create({ name, value: 1 });
      const num = counter.value;
      return Response.json({ process_number: String(num).padStart(7, '0') });
    }
    // Incremento ATÔMICO (updateMany + $inc): escreve no primário sem depender de
    // uma leitura prévia, eliminando a race que faria chamadas rápidas gerarem o
    // mesmo número de processo repetido.
    await svc.entities.Counter.updateMany({ name }, { $inc: { value: 1 } });
    // get-by-id retorna o valor fresco já incrementado (leitura por id não sofre
    // o atraso de réplica que afeta listagens).
    const fresh = await svc.entities.Counter.get(counter.id);
    const num = fresh.value;
    return Response.json({ process_number: String(num).padStart(7, '0') });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}