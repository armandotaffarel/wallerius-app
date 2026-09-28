import { createClientFromRequest } from 'npm:@base44/sdk@0.8.41';

// Audit guard: this function is only ever invoked by Base44 entity automations.
// A shared secret is passed via function_args.secret so direct/anonymous calls
// (which could otherwise spam AuditLog) are rejected.
const AUTOMATION_SECRET = 'au_70cbb0ed4f9a2a5b6e1dc3f0a5e9c1b7';

// Internal/platform-injected fields that the Base44 entity-update pipeline emits
// on every save. They are NOT user actions and must never produce an AuditLog
// entry — otherwise every "save" through a backoffice function (or every internal
// state sync) floods the log (we observed dozens of entries per single user edit,
// all reporting only created_by_id/is_sample/updated_date).
const SKIP_KEYS = new Set(['id', 'created_date', 'updated_date', 'created_by_id', 'is_sample']);
const CLOSED = 'negocio_efetivado';
const TERMINAL = ['negocio_perdido', 'cancelada'];

const now = () => new Date().toISOString();

// Filtra os campos verdadeiramente relevantes do payload de alteração.
// O pipeline de entity-automation inclui campos internos (created_by_id, is_sample,
// updated_date) em `changed_fields` mesmo quando não houve alteração de negócio —
// precisamos descartá-los antes de avaliar/mostrar a auditoria.
function relevantFields(fields) {
  if (!Array.isArray(fields)) return [];
  const out = [];
  for (const k of fields) {
    if (SKIP_KEYS.has(k)) continue;
    out.push(k);
  }
  return out;
}

// Recalcula os campos efetivamente alterados quando o payload não trouxer
// changed_fields (ou quando o conteúdo veio truncado por payload_too_large).
function diffFields(oldData, newData, provided) {
  if (Array.isArray(provided) && provided.length) {
    return relevantFields(provided);
  }
  if (!oldData || !newData) return [];
  const keys = new Set([...Object.keys(newData), ...Object.keys(oldData)]);
  const out = [];
  for (const k of keys) {
    if (SKIP_KEYS.has(k)) continue;
    if (JSON.stringify(oldData[k] ?? null) !== JSON.stringify(newData[k] ?? null)) out.push(k);
  }
  return out;
}

function buildLabel(entityType, d) {
  if (!d) return '';
  const parts = [];
  if (entityType === 'quote' && d.status === CLOSED) parts.push('Fechamento');
  if (d.process_number) parts.push(`Processo ${d.process_number}`);
  if (d.policy_number) parts.push(`Apólice ${d.policy_number}`);
  if (d.client_name) parts.push(d.client_name);
  return parts.join(' — ');
}

const mapType = (n) => (n === 'Policy' ? 'policy' : n === 'Quote' ? 'quote' : null);

// Caso especial: cancelar/remover uma PROPOSTA FECHADA (negocio_efetivado)
// quando o cliente não pagou nenhuma parcela. Reverte automaticamente a
// comissão e parcelas previstas, marca a apólice vinculada como cancelada e
// cria um movimento de cancelamento para a integridade do Dashboard/Relatórios.
// Se houver qualquer parcela recebida, NÃO reverte — apenas notifica para
// conciliação manual.
async function handleCloseProposalCancelled(svc, oldQuote) {
  if (!oldQuote || !oldQuote.id || oldQuote.status !== CLOSED) return { handled: false };

  const commissions = await svc.entities.Commission.filter({ policy_id: oldQuote.id }).catch(() => []);
  const schedules = await svc.entities.PolicyCommissionSchedule.filter({ policy_id: oldQuote.id }).catch(() => []);
  let linkedPolicies = await svc.entities.Policy.filter({ quote_id: oldQuote.id }).catch(() => []);
  if ((!linkedPolicies || linkedPolicies.length === 0) && oldQuote.process_number) {
    linkedPolicies = await svc.entities.Policy.filter({ policy_number: oldQuote.process_number }).catch(() => []);
  }

  const anyPaid =
    (commissions || []).some((c) => c.status === 'received')
    || (schedules || []).some((s) => (s.received_value || 0) > 0 || s.status === 'recebida' || s.status === 'parcialmente_recebida');

  const notify = async (title, message) => {
    if (!oldQuote.salesperson_email) return;
    try {
      await svc.entities.Notification.create({
        user_email: oldQuote.salesperson_email,
        type: 'system',
        title,
        message,
        link: '/closings',
        reseller_id: oldQuote.reseller_id || '',
      });
    } catch {}
  };

  if (anyPaid) {
    await notify(
      'Proposta fechada cancelada — parcelas pagas',
      `O fechamento ${oldQuote.process_number || ''} (${oldQuote.client_name || '-'}) foi cancelado/removido, mas existem parcelas pagas. Verifique a conciliação manualmente.`
    );
    return { handled: true, reversed: false, anyPaid: true };
  }

  // Nenhum pagamento — pode reverter com segurança.
  if (commissions && commissions.length) {
    try { await svc.entities.Commission.deleteMany({ policy_id: oldQuote.id }); } catch {}
  }
  for (const s of (schedules || [])) {
    try { await svc.entities.PolicyCommissionSchedule.update(s.id, { status: 'cancelada' }); } catch {}
  }
  const movDate = now();
  for (const p of (linkedPolicies || [])) {
    try {
      await svc.entities.Policy.update(p.id, { status: 'cancelada_por_solicitacao' });
      await svc.entities.PolicyMovement.create({
        policy_id: p.id,
        policy_number: p.policy_number || '',
        quote_id: oldQuote.id,
        process_number: oldQuote.process_number || '',
        type: 'cancelamento_solicitado',
        record_date: movDate,
        effect_date: movDate,
        reason: 'Fechamento cancelado pelo cliente (sem parcelas pagas)',
        premium_delta: -(p.net_premium || p.premium || 0),
        commission_delta: -(p.commission_value || 0),
        amount: p.net_premium || p.premium || 0,
        direction: 'negativo',
        client_name: p.client_name || oldQuote.client_name,
        insurer: p.insurer,
        insurance_line: p.insurance_line,
        reseller_id: p.reseller_id || oldQuote.reseller_id || '',
        salesperson_email: p.salesperson_email || oldQuote.salesperson_email || '',
        salesperson_name: p.salesperson_name || oldQuote.salesperson_name || '',
        notes: 'Cancelamento automático do fechamento sem parcelas pagas.',
      });
    } catch {}
  }

  await notify(
    'Proposta fechada cancelada (sem parcelas pagas)',
    `O fechamento ${oldQuote.process_number || ''} (${oldQuote.client_name || '-'}) foi cancelado/removido sem parcelas pagas. Apólice(s) vinculada(s) marcada(s) como cancelada(s) e comissões/parcelas revertidas automaticamente.`
  );
  return { handled: true, reversed: true, anyPaid: false };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const ev = payload?.event || {};
    const entityName = ev.entity_name;
    const action = ev.type;
    const entityType = mapType(entityName);
    if (!entityType || !action) return Response.json({ skipped: true });

    const svc = base44.asServiceRole;
    let data = payload?.data || null;
    const oldData = payload?.old_data || null;

    // Payload truncado: refaz a leitura atual do registro para manter o log fiel.
    if (payload?.payload_too_large && action !== 'delete' && ev.entity_id) {
      try { data = await svc.entities[entityName].get(ev.entity_id); } catch {}
    }

    const target = action === 'delete' ? (oldData || { id: ev.entity_id }) : (data || { id: ev.entity_id });
    const record_label = buildLabel(entityType, target);
    const changed = action === 'update' ? diffFields(oldData, data, payload?.changed_fields) : [];

    // Updates com nenhum campo efetivamente alterado (ex.: só updated_date)
    // não geram evento de auditoria útil e são ignorados.
    if (action === 'update' && changed.length === 0) {
      return Response.json({ success: true, skipped: true, reason: 'no field changed' });
    }

    const previous_values = {};
    const new_values = {};
    if (action === 'update') {
      for (const k of changed) {
        if (oldData) previous_values[k] = oldData[k] ?? null;
        if (data) new_values[k] = data[k] ?? null;
      }
    } else if (action === 'delete' && oldData) {
      Object.assign(previous_values, oldData);
    }

    await svc.entities.AuditLog.create({
      entity_type: entityType,
      entity_id: ev.entity_id,
      record_label,
      action,
      changed_fields: changed,
      previous_values,
      new_values,
      user_email: null,
      user_name: null,
    });

    // Registro dedicado de exclusão, visível somente pelo master.
    if (action === 'delete') {
      try {
        await svc.entities.ExclusionLog.create({
          entity_type: entityType,
          entity_id: ev.entity_id,
          record_label,
          previous_values: oldData || {},
          deleted_by_email: null,
          deleted_by_name: null,
        });
      } catch {}
    }

    // Caso especial: cancelamento/remoção de proposta fechada sem parcelas pagas.
    let cancel = null;
    if (entityType === 'quote' && oldData) {
      const cancelledViaUpdate = action === 'update' && oldData.status === CLOSED && TERMINAL.includes(data?.status);
      const removedWhenClosed = action === 'delete' && oldData.status === CLOSED;
      if (cancelledViaUpdate || removedWhenClosed) {
        cancel = await handleCloseProposalCancelled(svc, oldData);
      }
    }

    return Response.json({ success: true, cancel });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});