// Diagnóstico somente de leitura: não altera dados nem presume valores ausentes.
export function centralDataAudit(base, vendedores) {
  const formalPolicies = base.policies.filter(p => !String(p.id).startsWith('quote-'));
  const closedQuotes = base.quotes.filter(q => q.status === 'negocio_efetivado');
  const datasets = [
    ['Clientes', base.clients.length, 'Nome, CPF/CNPJ, contato, localização e responsável'],
    ['Oportunidades', base.opportunities.length, 'Etapa, origem, próxima ação e cotação vinculada'],
    ['Cotações', base.quotes.length, 'Processo, situação, seguradora e fechamento'],
    ['Apólices em produção', formalPolicies.length, 'Vigência, seguradora e processo de origem'],
    ['Tarefas', base.tasks.length, 'Responsável, prazo e conclusão'],
    ['Metas', base.goals.length, 'Período, responsável e valor'],
    ['Revendas', base.resellers.length, 'Vínculo comercial e distribuição da carteira'],
    ['Vendedores e prepostos ativos', vendedores.length, 'Identificação e atribuição comercial'],
  ];
  const issues = [
    ['Clientes sem vendedor', base.clients.filter(c => !c.salesperson_email).length, '/clientes', 'Definir o responsável pela carteira.'],
    ['Clientes sem telefone', base.clients.filter(c => !c.phone).length, '/clientes', 'Confirmar o contato antes do acompanhamento.'],
    ['Clientes sem UF', base.clients.filter(c => !c.state).length, '/clientes', 'Completar localização para distribuição regional.'],
    ['Oportunidades sem cotação vinculada', base.opportunities.filter(o => !o.quotation_id).length, '/crm', 'Revisar o vínculo quando houver processo de cotação.'],
    ['Oportunidades abertas sem próxima ação', base.opportunities.filter(o => !['won','lost','perdido'].includes(o.stage) && !o.next_action && !o.next_followup).length, '/crm', 'Registrar o próximo contato ou etapa.'],
    ['Fechamentos sem seguradora', closedQuotes.filter(q => !q.closing?.insurer && !q.closed_insurer && !q.insurer).length, '/fechamentos', 'Conferir a seguradora antes de corrigir o fechamento.'],
    ['Apólices sem processo vinculado', formalPolicies.filter(p => !p.quote_id && !p.process_number).length, '/gestao-apolices', 'Localizar o processo de origem antes de vincular.'],
    ['Tarefas sem responsável', base.tasks.filter(t => !t.completed && !t.assignee_email).length, '/crm', 'Atribuir um responsável às tarefas pendentes.'],
  ];
  return { datasets, issues };
}