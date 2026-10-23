import { normalizeStage } from '@/lib/crmStageMap';
export const terminalStages = ['won', 'emissao', 'lost', 'perdido'];
export const activeCrmQuery = { stage: { $nin: terminalStages } };
// Filas de agenda excluem oportunidades cujo retorno já foi concluído.
export const agendaLaneQuery = { agenda_concluded: { $ne: true } };
export const failedResults = ['sem_resposta', 'invalido', 'recusado'];
export const productLabels = { rural: 'Rural', equipment: 'Equipamentos', patrimonial: 'Patrimonial', fleet: 'Frota', life: 'Vida', auto: 'Automóvel', liability: 'Responsabilidade civil', corporate: 'Empresarial', other: 'Outros' };
export const channelLabels = { ligacao: 'Ligação', email: 'E-mail', presencial: 'Presencial', whatsapp: 'WhatsApp' };
export const resultLabels = { realizado: 'Conversei com o responsável', outro_contato: 'Falei com outro contato', sem_resposta: 'Sem resposta', invalido: 'Contato inválido', recusado: 'Contato recusado' };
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
  const email = (user?.role === 'master' || user?.role === 'backoffice') ? seller : user?.email;
  if (email) query.push({ salesperson_email: email });
  if (search.trim()) {
    const term = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.push({ $or: ['client_name', 'property_name', 'salesperson_name'].map(field => ({ [field]: { $regex: term, $options: 'i' } })) });
  }
  return query.length ? { $and: query } : {};
}
// Classificação da "situação" do registro para a aba Todos os registros.
// Cores por importância: azul (andamento), âmbar (fechamento parcial — atenção),
// verde (fechado — sucesso), cinza (encerrado — neutro).
export const situationLabels = {
  andamento: 'Em andamento',
  fechamento_parcial: 'Fechamento parcial',
  fechado: 'Fechado',
  encerrado: 'Encerrado',
};
export const situationStyles = {
  andamento: { badge: 'bg-primary/10 text-primary border-primary/30', dot: 'bg-primary' },
  fechamento_parcial: { badge: 'bg-chart-3/10 text-chart-3 border-chart-3/30', dot: 'bg-chart-3' },
  fechado: { badge: 'bg-secondary/10 text-secondary border-secondary/30', dot: 'bg-secondary' },
  encerrado: { badge: 'bg-muted text-muted-foreground border-border', dot: 'bg-muted-foreground' },
};
export const situationOf = (opp) => {
  const stage = normalizeStage(opp.stage);
  if (['emissao', 'won'].includes(opp.stage) || stage === 'emissao') return 'fechado';
  if (['perdido', 'lost'].includes(opp.stage) || stage === 'perdido') return 'encerrado';
  const hasQuote = opp.quotation_id && String(opp.quotation_id).trim() !== '';
  const inNegotiation = ['negociacao', 'proposta_apresentada', 'proposal', 'negotiation'].includes(stage) || ['negotiation', 'proposal'].includes(opp.stage);
  if (hasQuote && inNegotiation) return 'fechamento_parcial';
  return 'andamento';
};
// Queries MongoDB para cada situação (combinar com crmScope via $and).
export const situationQueries = {
  andamento: { $and: [
    { stage: { $nin: ['won', 'emissao', 'lost', 'perdido'] } },
    { $or: [
      { quotation_id: { $in: [null, ''] } },
      { stage: { $nin: ['negociacao', 'proposta_apresentada', 'proposal', 'negotiation'] } },
    ] },
  ] },
  fechamento_parcial: { quotation_id: { $nin: [null, ''] }, stage: { $in: ['negociacao', 'proposta_apresentada', 'proposal', 'negotiation'] } },
  // "Fechado" = fechamento registrado NO CRM (passou pelo fluxo de contatos,
  // deixando histórico). Oportunidades marcadas como "won" sem contact_history
  // são fechamentos registrados fora do CRM e ficam de fora desta aba.
  fechado: { stage: { $in: ['emissao', 'won'] }, contact_history: { $exists: true, $ne: [] } },
  encerrado: { stage: { $in: ['perdido', 'lost'] } },
};
export const originLabels = { indication: 'Indicação', pivot: 'Pivô', prospecting: 'Prospecção', whatsapp: 'WhatsApp', event: 'Evento', other: 'Outros' };
export const queueQueries = {
  combinado: { contact_result: 'realizado', return_kind: 'combinado' },
  proprio: { contact_result: 'realizado', return_kind: 'proprio' },
  frustrados: { contact_result: { $in: failedResults } },
  pendentes: { $or: [{ contact_result: { $exists: false } }, { contact_result: null }, { contact_result: '' }, { contact_result: 'realizado', return_kind: { $nin: ['combinado', 'proprio'] } }] },
};
export function validateCrmStep(form, step, original) {
  if (step === 0) {
    if (!form.client_name?.trim() || !form.client_cpf_cnpj?.trim() || !form.city?.trim() || !form.state) return 'Preencha nome, CPF/CNPJ, município e estado.';
    if (!form.client_phone?.trim() && !form.client_email?.trim()) return 'Informe ao menos um telefone ou e-mail para concluir.';
    return '';
  }
  if (step === 1) {
    if (form.had_contact === false) {
      if (!form.next_followup || !form.next_action?.trim()) return 'Programe a data e o objetivo da primeira abordagem.';
      return '';
    }
    if (!form.contact_channel || !form.contact_result || !form.contact_date || !form.conversation_notes?.trim()) return 'Informe o canal, a data, o resultado e o registro do contato.';
    if (form.contact_date > crmToday()) return 'A data do contato não pode estar no futuro.';
    if (form.contact_channel === 'whatsapp' && !form.call_before_whatsapp) return 'Informe se tentou ligação antes do WhatsApp.';
    if (!terminalStages.includes(form.stage)) {
      if (!form.next_followup || !form.next_action?.trim()) return 'Informe a data e o objetivo do próximo contato.';
      if (form.next_followup < crmToday() && form.next_followup !== original?.next_followup?.slice(0, 10)) return 'O novo retorno deve ser hoje ou em uma data futura.';
      if ((form.contact_result === 'realizado' || form.contact_result === 'outro_contato') && !form.return_kind) return 'Informe se o retorno foi combinado com o segurado.';
    }
  }
  return '';
}