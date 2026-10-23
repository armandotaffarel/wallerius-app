import { base44 } from '@/api/base44Client';
import { getUserDisplayName } from '@/lib/userDisplay';

const editable = ['client_name','client_cpf_cnpj','client_phone','client_email','property_name','city','state','person_type','origin','prospection_agent_name','first_contact_date','contact_date','contact_channel','contact_result','return_kind','call_before_whatsapp','conversation_notes','next_followup','next_followup_time','next_action','product','ramo','estimated_premium','area_ha','culture','risk_description','insured_items','current_insurer','current_policy_end_date','notes','documents','is_draft','first_contact_return_date'];
export default async function crmGuidedSave(form, original, user, owner, contactOnly = false, isDraft = false) {
  const latest = original?.id ? await base44.entities.CRMOpportunity.get(original.id) : null;
  const fields = contactOnly ? ['contact_date','contact_channel','contact_result','return_kind','call_before_whatsapp','conversation_notes','next_followup','next_followup_time','next_action'] : editable;
  const patch = Object.fromEntries(fields.filter(k => form[k] !== undefined).map(k => [k, form[k]]));
  for (const k of ['estimated_premium','area_ha']) if (k in patch) patch[k] = Number(patch[k]) || 0;
  for (const k of ['return_kind','call_before_whatsapp','person_type','origin','first_contact_date','first_contact_return_date']) if (patch[k] === '') delete patch[k];
  // Rascunho: marca is_draft; conclusão do cadastro limpa a flag.
  patch.is_draft = !!isDraft;
  const now = new Date().toISOString();
  const firstApproach = form.first_approach || form.had_contact === false;
  if (firstApproach && !contactOnly) {
    // Primeira abordagem sem contato ainda: agenda o retorno, sem registrar histórico de contato.
    if (form.next_followup) patch.first_contact_return_date = form.next_followup;
    patch.last_movement_at = now;
  } else {
    const history = [...(latest?.contact_history || [])];
    const contactChanged = contactOnly || !latest || ['contact_date','contact_channel','contact_result','conversation_notes'].some(k => (latest[k] || '') !== (form[k] || ''));
    if (contactChanged) {
      let contactNumber = null, contactCode = '';
      try {
        const res = await base44.functions.invoke('nextContactNumber', {});
        contactNumber = res?.data?.contact_number || null;
        contactCode = res?.data?.contact_code || '';
      } catch (_e) { /* falha da numeração não bloqueia o registro do contato */ }
      if (latest?.conversation_notes && history.length === 0) history.push({ date: (latest.last_contact || latest.first_contact_date || '').slice(0, 10), notes: latest.conversation_notes, user_name: latest.salesperson_name || '' });
      history.push({ contact_number: contactNumber, contact_code: contactCode, recorded_at: now, date: form.contact_date, channel: form.contact_channel, result: form.contact_result, notes: form.conversation_notes, return_kind: form.return_kind || '', next_followup: form.next_followup || '', next_followup_time: form.next_followup_time || '', next_action: form.next_action || '', user_name: getUserDisplayName(user) });
      patch.contact_history = history;
      patch.last_contact = `${form.contact_date}T12:00:00-03:00`;
      if (form.next_followup) patch.agenda_concluded = false;
    }
    patch.last_movement_at = now;
  }
  if (latest) return base44.entities.CRMOpportunity.update(latest.id, patch);
  let processNumber = '';
  try {
    const res = await base44.functions.invoke('nextCrmProcessNumber', {});
    processNumber = res?.data?.process_number || '';
  } catch (_e) { /* falha da numeração não bloqueia a criação da oportunidade */ }
  return base44.entities.CRMOpportunity.create({ ...patch, process_number: processNumber, stage: 'lead', salesperson_email: owner?.email || user.email, salesperson_name: owner?.label || getUserDisplayName(user), reseller_id: owner?.reseller_id || user.reseller_id || '' });
}