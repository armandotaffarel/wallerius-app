export const terminalStages = ['won', 'emissao', 'lost', 'perdido'];
export const activeCrmQuery = { stage: { $nin: terminalStages } };
export const failedResults = ['sem_resposta', 'invalido', 'recusado'];
export const productLabels = { rural: 'Rural', equipment: 'Equipamentos', patrimonial: 'Patrimonial', fleet: 'Frota', life: 'Vida', auto: 'Automóvel', liability: 'Responsabilidade civil', corporate: 'Empresarial', other: 'Outros' };
export const channelLabels = { ligacao: 'Ligação', email: 'E-mail', presencial: 'Presencial', whatsapp: 'WhatsApp' };
export const resultLabels = { realizado: 'Contato realizado', sem_resposta: 'Sem resposta', invalido: 'Contato inválido', recusado: 'Contato recusado' };
export const returnLabels = { combinado: 'Combinado com o segurado', proprio: 'Agendado por mim' };
export const crmToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const crmDate = value => value ? value.slice(0, 10).split('-').reverse().join('/') : 'Não informado';
export const crmMoney = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const combineCrmQuery = (...queries) => {
  const clauses = queries.filter(q => q && Object.keys(q).length);
  return clauses.length ? { $and: clauses } : {};
};
export function crmScope(user, seller, search = '') {
  const query = [];
  const email = user?.role === 'master' ? seller : user?.email;
  if (email) query.push({ salesperson_email: email });
  if (search.trim()) {
    const term = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.push({ $or: ['client_name', 'property_name', 'salesperson_name'].map(field => ({ [field]: { $regex: term, $options: 'i' } })) });
  }
  return query.length ? { $and: query } : {};
}
export const queueQueries = {
  combinado: { contact_result: 'realizado', return_kind: 'combinado' },
  proprio: { contact_result: 'realizado', return_kind: 'proprio' },
  frustrados: { contact_result: { $in: failedResults } },
  pendentes: { $or: [{ contact_result: { $exists: false } }, { contact_result: null }, { contact_result: '' }, { contact_result: 'realizado', return_kind: { $nin: ['combinado', 'proprio'] } }] },
};
export function validateCrmStep(form, step, original) {
  if (step === 0 && (!form.client_name?.trim() || !form.client_cpf_cnpj?.trim() || !form.city?.trim() || !form.state)) return 'Preencha nome, CPF/CNPJ, cidade e estado.';
  if (step === 1) {
    if (!form.contact_channel || !form.contact_result || !form.contact_date || !form.conversation_notes?.trim()) return 'Informe o canal, a data, o resultado e o registro do contato.';
    if (form.contact_date > crmToday()) return 'A data do contato não pode estar no futuro.';
    if (form.contact_channel === 'whatsapp' && !form.call_before_whatsapp) return 'Informe se tentou ligação antes do WhatsApp.';
    if (!terminalStages.includes(form.stage)) {
      if (!form.next_followup || !form.next_action?.trim()) return 'Informe a data e o objetivo do próximo contato.';
      if (form.next_followup < crmToday() && form.next_followup !== original?.next_followup?.slice(0, 10)) return 'O novo retorno deve ser hoje ou em uma data futura.';
      if (form.contact_result === 'realizado' && !form.return_kind) return 'Informe se o retorno foi combinado com o segurado.';
    }
  }
  return '';
}