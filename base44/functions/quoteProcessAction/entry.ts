import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { nextProcessNumber } from '../../shared/quoteProcessNumber.ts';
import { prepostoFieldsFromQuote } from '../../shared/policyPrepostos.ts';

const now = () => new Date().toISOString();

// Nome de exibição do usuário: apelido > nome cadastrado > nome da conta > e-mail.
// Evita mostrar o nome derivado automaticamente do e-mail em timelines, auditoria e atribuições.
function displayName(user) {
  if (!user) return 'Usuário';
  return user.nickname || user.display_name || user.full_name || user.email || 'Usuário';
}

// Resolve o grupo_id a partir da revenda informada, com fallback no grupo_id
// já carimbado no registro (Quote/Policy). Necessário para que a produção nova
// nasça já marcada com o grupo, permitindo admin_revenda/gestor_grupo enxergarem
// via RLS de grupo — sem isso, histórico importado fica invisível a esses perfis.
async function resolveGrupoId(svc, existing, reseller_id) {
  if (existing?.grupo_id) return existing.grupo_id;
  const rid = reseller_id || existing?.reseller_id;
  if (!rid) return '';
  try {
    const revs = await svc.entities.Reseller.filter({ id: rid });
    return revs?.[0]?.grupo_id || '';
  } catch {
    return '';
  }
}

async function addTimeline(svc, quote, user, event_type, description, previous_status, new_status) {
  await svc.entities.QuoteTimeline.create({
    quote_id: quote.id,
    process_number: quote.process_number,
    user_email: user?.email || 'sistema',
    user_name: user ? displayName(user) : 'Sistema',
    user_role: user?.role || '-',
    event_type,
    previous_status: previous_status || null,
    new_status: new_status || null,
    description,
  });
}

// Agrega as URLs dos anexos vinculados ao Quote (cadastro, fechamento, pós-fechamento
// e transmissão) em uma lista única de strings, para propagar como `documents[]` no
// registro da apólice (Policy). Garante que os PDFs anexados durante o processo de
// cotacão/renovação fiquem vinculados à apólice emitida — não apenas dentro do Quote.
function aggregateQuoteDocuments(quote, transmissionData) {
  const urls = new Set();
  const add = (u) => { if (typeof u === 'string' && u.trim()) urls.add(u.trim()); };
  for (const d of (quote.documents || [])) add(typeof d === 'string' ? d : d?.url);
  for (const d of (quote.closing_documents || [])) add(typeof d === 'string' ? d : d?.url);
  for (const d of (quote.closed_documents || [])) add(typeof d === 'string' ? d : d?.url);
  add(transmissionData?.policy_pdf);
  add(transmissionData?.transmission_proof);
  return Array.from(urls);
}

async function notify(svc, user_email, title, message, link, reseller_id) {
  if (!user_email) return;
  await svc.entities.Notification.create({
    user_email, type: 'system', title, message, link: link || '', reseller_id: reseller_id || '',
  });
}

// Atualiza a cotação e grava no log de auditoria os campos efetivamente alterados,
// com valores anteriores e novos, para visibilidade completa de quem mudou o quê e quando.
async function updateQuote(svc, quote, user, changes) {
  const previous_values = {};
  const changed_fields = [];
  for (const k of Object.keys(changes)) {
    const oldVal = quote[k] ?? null;
    const newVal = changes[k] ?? null;
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      previous_values[k] = oldVal;
      changed_fields.push(k);
    }
  }
  await svc.entities.Quote.update(quote.id, changes);
  if (changed_fields.length > 0) {
    await svc.entities.AuditLog.create({
      entity_type: 'quote',
      entity_id: quote.id,
      record_label: quote.process_number ? `Processo nº ${quote.process_number}` : '',
      action: 'update',
      changed_fields,
      previous_values,
      new_values: changes,
      user_email: user?.email || '',
      user_name: user ? displayName(user) : '',
    });
  }
  // Sincroniza a oportunidade de CRM vinculada quando o status (ou outros
  // campos) da cotação muda — mantém o CRM como espelho da cotação.
  if (quote?.opportunity_id) {
    await syncOpportunityFromQuote(svc, { ...quote, ...changes });
  }
}

// Mapeia status da cotação (Quote) → etapa do CRM (CRMOpportunity).
// Mesma tabela do frontend (crmStageMap.js) — fonte única de verdade para
// sincronização bidirecional. Mantida aqui para o backend não depender do
// cliente e vice-versa; se alterar uma, altere a outra.
const QUOTE_STATUS_TO_CRM_STAGE = {
  cadastrando: 'em_cotacao', aguardando_atribuicao: 'em_cotacao', atribuida_operador: 'em_cotacao',
  em_cotacao: 'em_cotacao', em_negociacao_seguradora: 'em_cotacao', pendencia_informacoes: 'em_cotacao',
  pronta_enviar_vendedor: 'proposta_apresentada', enviada_vendedor: 'proposta_apresentada', proposta_apresentada: 'proposta_apresentada',
  em_negociacao: 'negociacao', revisao_solicitada: 'negociacao', negociacao_fechada: 'negociacao', dados_fechamento_pendente: 'negociacao',
  aguardando_transmissao: 'emissao', atribuida_transmissao: 'emissao', em_transmissao: 'emissao', pendencia_transmissao: 'emissao',
  transmitida: 'emissao', apolice_emitida: 'emissao', negocio_efetivado: 'emissao',
  negocio_perdido: 'perdido', cancelada: 'perdido',
};

// Sincroniza a oportunidade de CRM vinculada à cotação: atualiza
// quotation_status, quotation_number e a etapa (stage) do funil a partir do
// status atual da Quote. Silencioso — falhas pontuais não interrompem o fluxo
// principal da cotação (a cotação é a fonte primária; a oportunidade é espelho).
async function syncOpportunityFromQuote(svc, quote) {
  const oppId = quote?.opportunity_id;
  if (!oppId) return;
  try {
    const opps = await svc.entities.CRMOpportunity.filter({ id: oppId });
    const opp = opps?.[0];
    if (!opp) return;
    const newStage = QUOTE_STATUS_TO_CRM_STAGE[quote.status] || opp.stage;
    const changes = { quotation_status: quote.status || '', quotation_number: quote.process_number || opp.quotation_number || '', last_movement_at: now() };
    if (newStage && newStage !== opp.stage) changes.stage = newStage;
    // Quando o fechamento é registrado na aba COTAÇÕES (negocio_efetivado),
    // espelha os dados do fechamento na oportunidade de CRM — seguradora,
    // prêmio, vigência, pagamento e vendedor responsável — encaminhando o
    // FECHAMENTO para dentro do CRM, vinculado ao vendedor e ao processo do CRM.
    if (quote.status === 'negocio_efetivado') {
      const cl = quote.closing || {};
      changes.estimated_premium = quote.net_premium || quote.total_premium || opp.estimated_premium || 0;
      changes.current_insurer = quote.closed_insurer || quote.insurer || opp.current_insurer || '';
      changes.closing = {
        insurer: quote.closed_insurer || quote.insurer || '',
        net_premium: quote.net_premium || 0,
        total_premium: quote.total_premium || 0,
        coverage_start: quote.closing_coverage_start || cl.coverage_start || '',
        coverage_end: cl.coverage_end || '',
        payment_method: quote.payment_method || cl.payment_method || '',
        installments_count: quote.installments_count || cl.installments_count || 0,
        salesperson_email: quote.salesperson_email || opp.salesperson_email || '',
        salesperson_name: quote.salesperson_name || opp.salesperson_name || '',
        effectuated_at: quote.effectuated_at || now(),
      };
    }
    // Só grava se algo mudou de fato.
    const changed = Object.keys(changes).some((k) => JSON.stringify(changes[k]) !== JSON.stringify(opp[k] ?? null));
    if (changed) await svc.entities.CRMOpportunity.update(oppId, changes);
  } catch {
    // best-effort: a sincronização nunca pode quebrar a operação da cotação.
  }
}

// Recalcula o prêmio apresentado a partir das propostas cadastradas na cotação
// e espelha esse valor na oportunidade de CRM vinculada (estimated_premium),
// mensurando a proposta apresentada no CRM. Prioriza a proposta recomendada;
// caso contrário, a de maior prêmio total. Silencioso — falhas pontuais não
// interrompem o fluxo. O critério de permissões da oportunidade (vendedor vê
// somente suas próprias demandas) é preservado pelo RLS existente.
async function syncPresentedPremiumToOpp(svc, quote) {
  const oppId = quote?.opportunity_id;
  if (!oppId) return;
  try {
    const proposals = await svc.entities.Proposal.filter({ quote_id: quote.id });
    if (!proposals || proposals.length === 0) return;
    const num = (p) => Number(p?.total_premium || p?.net_premium || 0);
    const recommended = proposals.find((p) => p.recommended);
    const pick = recommended || proposals.reduce((best, p) => (num(p) > num(best) ? p : best), proposals[0]);
    const value = num(pick);
    if (!value) return;
    const opps = await svc.entities.CRMOpportunity.filter({ id: oppId });
    const opp = opps?.[0];
    if (!opp) return;
    const changes = { estimated_premium: value, last_movement_at: now() };
    const changed = Object.keys(changes).some((k) => JSON.stringify(changes[k]) !== JSON.stringify(opp[k] ?? null));
    if (changed) await svc.entities.CRMOpportunity.update(oppId, changes);
  } catch {
    // best-effort: a mensuração nunca pode quebrar o registro da proposta.
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    const body = await req.json();
    const { action } = body;
    const isMaster = user.role === 'master';
    const isOperator = user.role === 'backoffice' || isMaster;

    if (action === 'create') {
      const process_number = await nextProcessNumber(svc);
      // vendedores só podem criar processos na própria revenda; apenas master/backoffice
      // podem informar reseller_id explicitamente no corpo da requisição.
      const reseller_id = isOperator ? (body.reseller_id || user.reseller_id || '') : (user.reseller_id || '');
      // Operadores podem selecionar o vendedor responsável pela cotação; caso contrário, o próprio criador é o vendedor.
      const salesperson_email = isOperator && body.salesperson_email ? body.salesperson_email : user.email;
      const salesperson_name = isOperator && body.salesperson_email ? (body.salesperson_name || body.salesperson_email) : displayName(user);
      // Operador pode se atribuir como responsável já na criação, para pular a fila de atribuição
      // assim que o vendedor enviar o processo para cotação. Pode também já designar outro operador,
      // ou simplesmente deixar o processo na fila (sem operador vinculado).
      const selfOperator = isOperator && body.self_operator;
      const otherOperatorEmail = isOperator && body.operator_email && body.operator_email !== user.email ? body.operator_email : '';
      const otherOperatorName = otherOperatorEmail ? (body.operator_name || body.operator_email) : '';
      const operator_email = selfOperator ? user.email : otherOperatorEmail;
      const operator_name = selfOperator ? displayName(user) : otherOperatorName;
      const grupo_id_on_create = await resolveGrupoId(svc, null, reseller_id);
      // Renovações de carteira (origem=renovacao_carteira) registram a apólice anterior
      // (número, seguradora, vigência e prêmio) e o anexo da apólice, mantendo o histórico
      // separado das cotações que entram normalmente.
      const origem = body.origem === 'renovacao_carteira' ? 'renovacao_carteira' : 'novo_negocio';

      // Barreira anti-duplicação e supressão de geração automática.
      const DUPLICATE_OPEN_STATUSES = [
        'cadastrando', 'aguardando_atribuicao', 'atribuida_operador', 'em_cotacao',
        'em_negociacao_seguradora', 'pendencia_informacoes', 'pronta_enviar_vendedor',
        'enviada_vendedor', 'proposta_apresentada', 'em_negociacao', 'revisao_solicitada',
        'negociacao_fechada', 'dados_fechamento_pendente', 'aguardando_transmissao',
        'atribuida_transmissao', 'em_transmissao', 'pendencia_transmissao',
      ];
      // Endossos (alteração de apólice vigente do mesmo cliente+ramo) ignoram a
      // barreira anti-duplicação: é legítimo ter dois processos em aberto para o
      // mesmo cliente + ramo quando um deles é um endosso.
      const isEndosso = !!body.is_endosso;
      const cpfNorm = (body.client_cpf_cnpj || '').replace(/\D/g, '');
      const clientInput = (body.client_name || '').trim().toLowerCase();
      const hasPriorPolicy = origem === 'renovacao_carteira' && body.prior_policy_number && body.prior_policy_number.trim();

      // 1) Duplicação exata por apólice anterior (renovação com nº da apólice
      //    anterior) — bloqueio duro, pois é o mesmo contrato anterior.
      if (!isEndosso && hasPriorPolicy && clientInput) {
        const priorInput = body.prior_policy_number.trim();
        const recent = await svc.entities.Quote.filter({ origem: 'renovacao_carteira', prior_policy_number: priorInput }, '-created_date', 200);
        const existing = recent.find((q) => DUPLICATE_OPEN_STATUSES.includes(q.status) && (q.client_name || '').trim().toLowerCase() === clientInput);
        if (existing) {
          return Response.json({ error: `Já existe o processo nº ${existing.process_number} em aberto para este cliente / apólice anterior. Reabra ou finalize esse processo antes de criar um novo idêntico.` }, { status: 409 });
        }
      }

      // 2) Supressão de renovação automática: ao criar uma renovação de carteira
      //    manual, identifica processos de renovação em aberto do mesmo cliente +
      //    ramo, sem sucessor e vencendo (janela de geração automática do
      //    agendador). O operador valida antes de criar; ao confirmar, o novo
      //    processo manual é vinculado como sucessor desses processos, impedindo
      //    que o agendador (walletRenewalScheduler) gere um duplicado.
      let linkSuccessorIds = [];
      if (!isEndosso && origem === 'renovacao_carteira' && body.type && (cpfNorm || clientInput)) {
        const today = new Date();
        const DAY_MS = 86400000;
        const isDue = (endStr) => {
          if (!endStr) return false;
          const end = new Date(endStr);
          if (isNaN(end.getTime())) return false;
          const days = Math.ceil((end - today) / DAY_MS);
          return days <= 30 && days >= -7;
        };
        // CPF "real" = dígitos válidos (11 ou 14) e não-todos-zeros.
        // Muitas renovações antigas ficaram com CPF placeholder "000.000.000-00",
        // o que fazia a detecção casar clientes diferentes. Agora o critério
        // principal é o NOME do cliente; o CPF só é exigido quando ambos
        // (entrada e candidato) têm um CPF real.
        const isPlaceholderDoc = (s) => { const d = (s || '').replace(/\D/g, ''); return !d || d.length < 11 || d === '0'.repeat(d.length); };
        const inputCpfReal = cpfNorm && !isPlaceholderDoc(cpfNorm);
        const matchesClient = (q) => {
          if ((q.client_name || '').trim().toLowerCase() !== clientInput) return false;
          if (!inputCpfReal) return true;
          if (isPlaceholderDoc(q.client_cpf_cnpj)) return true;
          return (q.client_cpf_cnpj || '').replace(/\D/g, '') === cpfNorm;
        };
        const recent = await svc.entities.Quote.filter({ origem: 'renovacao_carteira', type: body.type }, '-created_date', 200);
        const candidates = recent.filter((q) =>
          [...DUPLICATE_OPEN_STATUSES, 'transmitida'].includes(q.status) &&
          !q.successor_renewal_id &&
          isDue(q.prior_coverage_end) &&
          matchesClient(q)
        );
        if (candidates.length > 0 && !body.confirm_link_successors) {
          return Response.json({
            error: 'pending_auto_renewals',
            candidates: candidates.map((c) => ({ id: c.id, process_number: c.process_number, type: c.type, prior_coverage_end: c.prior_coverage_end, prior_insurer: c.prior_insurer, client_name: c.client_name })),
          }, { status: 409 });
        }
        if (body.confirm_link_successors) linkSuccessorIds = candidates.map((c) => c.id);
      }

      // 3) Barreira genérica cliente + ramo para NOVO_NEGOCIO (renovações já
      //    tratadas acima com validação + supressão do agendador).
      if (!isEndosso && origem === 'novo_negocio' && body.client_name && body.type) {
        const recent = await svc.entities.Quote.filter({ origem, type: body.type }, '-created_date', 200);
        const existing = recent.find((q) => DUPLICATE_OPEN_STATUSES.includes(q.status) && (q.client_name || '').trim().toLowerCase() === clientInput);
        if (existing) {
          return Response.json({ error: `Já existe o processo nº ${existing.process_number} em aberto para este cliente (${body.type.trim()}). Reabra ou finalize esse processo antes de criar um novo idêntico.` }, { status: 409 });
        }
      }

      // 3b) Barreira de vínculo com oportunidade de CRM: se a criação veio de
      //     uma oportunidade (opportunity_id) que JÁ possui cotação vinculada,
      //     não cria duplicata — retorna a cotação existente para o frontend
      //     oferecer "Abrir cotação". Apenas Master pode forçar a criação de
      //     uma segunda cotação (body.allow_second_quote).
      let opp_clientName = '';
      let opp_readyAt = now();
      if (body.opportunity_id) {
        try {
          const linkedOpps = await svc.entities.CRMOpportunity.filter({ id: body.opportunity_id });
          const opp = linkedOpps?.[0];
          if (opp) {
            opp_clientName = opp.client_name || '';
            opp_readyAt = opp.ready_to_quote_at || now();
            if (opp.quotation_id && !body.allow_second_quote) {
              const existingQ = await svc.entities.Quote.filter({ id: opp.quotation_id });
              const eq = existingQ?.[0];
              if (eq && DUPLICATE_OPEN_STATUSES.includes(eq.status)) {
                return Response.json({ error: 'duplicate_opportunity_quote', existing: { id: eq.id, process_number: eq.process_number, status: eq.status } }, { status: 409 });
              }
            }
          }
        } catch { /* best-effort */ }
      }

      const priorFields = origem === 'renovacao_carteira' ? {
        prior_policy_number: body.prior_policy_number || '',
        prior_insurer: body.prior_insurer || '',
        prior_coverage_start: body.prior_coverage_start || '',
        prior_coverage_end: body.prior_coverage_end || '',
        prior_premium: body.prior_premium || 0,
        prior_apolice_url: body.prior_apolice_url || '',
        prior_apolice_name: body.prior_apolice_name || '',
        bonus_class: body.bonus_class || '',
      } : {};
      const quote = await svc.entities.Quote.create({
        process_number,
        type: body.type || 'A definir',
        status: 'cadastrando',
        priority: 'media',
        origem,
        is_endosso: !!body.is_endosso,
        client_id: body.client_id || '',
        opportunity_id: body.opportunity_id || '',
        client_name: body.client_name || '',
        client_cpf_cnpj: body.client_cpf_cnpj || '',
        salesperson_email,
        salesperson_name,
        reseller_id,
        grupo_id: grupo_id_on_create,
        details: {},
        ...(operator_email ? { operator_email, operator_name } : {}),
        ...priorFields,
      });
      const createdForOther = salesperson_email !== user.email;
      const operatorText = selfOperator
        ? ` (${displayName(user)} como operador responsável)`
        : (otherOperatorEmail ? ` (operador: ${otherOperatorName})` : ' (na fila de atribuição)');
      await addTimeline(svc, quote, user, 'processo_criado', `Processo nº ${process_number} criado por ${displayName(user)}${createdForOther ? ` para ${salesperson_name}` : ''}${operatorText}`, null, 'cadastrando');
      await svc.entities.AuditLog.create({
        entity_type: 'quote', entity_id: quote.id, record_label: `Processo nº ${process_number}`,
        action: 'create', new_values: { status: 'cadastrando', salesperson_email },
        user_email: user.email, user_name: displayName(user),
      });
      // Vincula o novo processo manual como sucessor das renovações em aberto
      // detectadas, suprimindo a geração automática duplicada do agendador.
      if (linkSuccessorIds.length > 0) {
        for (const origId of linkSuccessorIds) {
          try { await svc.entities.Quote.update(origId, { successor_renewal_id: quote.id, successor_renewal_created_at: now() }); } catch { /* falha pontual não bloqueia a criação */ }
        }
        await addTimeline(svc, quote, user, 'renovacao_vinculada_manual', `Processo vinculado manualmente como sucessor de ${linkSuccessorIds.length} renovação(ões) em aberto para impedir geração automática duplicada.`, null, 'cadastrando');
      }
      if (createdForOther) {
        await notify(svc, salesperson_email, 'Novo processo criado para você', `${displayName(user)} criou o processo nº ${process_number} e atribuiu você como vendedor responsável.`, `/quote-process?id=${quote.id}`, reseller_id);
      }
      // Vínculo bidirecional oportunidade ↔ cotação: grava quotation_id/number na
      // oportunidade de origem e avança a etapa para "Em cotação". Registra na
      // linha do tempo da cotação a origem CRM.
      if (body.opportunity_id) {
        try {
          await svc.entities.CRMOpportunity.update(body.opportunity_id, {
            quotation_id: quote.id,
            quotation_number: quote.process_number,
            quotation_status: quote.status,
            stage: 'em_cotacao',
            ready_to_quote_at: opp_readyAt,
            last_movement_at: now(),
          });
          await addTimeline(svc, quote, user, 'cotacao_criada_do_crm', `Cotação criada a partir da oportunidade de CRM "${opp_clientName || ''}" e vinculada à oportunidade.`, null, 'cadastrando');
        } catch { /* best-effort: o vínculo nunca pode impedir a criação da cotação */ }
      }
      return Response.json({ success: true, quote });
    }

    // Endosso concluído na apólice: abre um processo de cotação que documenta o
    // que foi feito (apólice, processo do endosso, tipo e valores) e notifica o
    // Master. O processo nasce no status 'endosso_registrado' — não entra em
    // produção, fechamentos ou comissões, pois o efeito financeiro já foi
    // registrado na movimentação da apólice.
    if (action === 'create_endorsement') {
      if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
      const process_number = await nextProcessNumber(svc);
      const reseller_id = body.reseller_id || '';
      const grupo_id = await resolveGrupoId(svc, null, reseller_id);
      const money = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const summary = [
        `Endosso ${body.endorsement_process_number || ''} na apólice ${body.policy_number || '-'}`.replace(/\s+/g, ' ').trim(),
        body.endorsement_type_label || '',
        body.reason || '',
        `Δ prêmio ${money(body.premium_delta)}`,
      ].filter(Boolean).join(' · ');
      const quote = await svc.entities.Quote.create({
        process_number,
        type: body.type || 'A definir',
        status: 'endosso_registrado',
        priority: 'media',
        origem: 'novo_negocio',
        is_endosso: true,
        policy_id: body.policy_id || '',
        endorsement_process_number: body.endorsement_process_number || '',
        endorsement_movement_id: body.movement_id || '',
        client_id: body.client_id || '',
        client_name: body.client_name || '',
        client_cpf_cnpj: body.client_cpf_cnpj || '',
        insurer: body.insurer || '',
        salesperson_email: body.salesperson_email || '',
        salesperson_name: body.salesperson_name || '',
        reseller_id,
        grupo_id,
        operator_email: user.email,
        operator_name: displayName(user),
        notes: summary,
        details: {
          policy_number: body.policy_number || '',
          endorsement_process_number: body.endorsement_process_number || '',
          movement_id: body.movement_id || '',
        },
      });
      await addTimeline(svc, quote, user, 'endosso_registrado', summary, null, 'endosso_registrado');
      await svc.entities.AuditLog.create({
        entity_type: 'quote', entity_id: quote.id, record_label: `Processo nº ${process_number}`,
        action: 'create',
        new_values: {
          status: 'endosso_registrado',
          policy_number: body.policy_number || '',
          endorsement_process_number: body.endorsement_process_number || '',
          premium_delta: body.premium_delta || 0,
        },
        user_email: user.email, user_name: displayName(user),
      });
      // Notifica o Master informando o movimento realizado.
      const masters = await svc.entities.User.filter({ role: 'master' });
      for (const m of (masters || [])) {
        if (!m?.email) continue;
        await notify(
          svc,
          m.email,
          `Endosso ${body.endorsement_process_number || ''} registrado`.replace(/\s+/g, ' ').trim(),
          `${summary} · Processo nº ${process_number}`,
          `/processo-cotacao?id=${quote.id}`,
          reseller_id,
        );
      }
      return Response.json({ success: true, quote });
    }

    const { quote_id } = body;
    if (!quote_id) return Response.json({ error: 'quote_id obrigatório' }, { status: 400 });
    const quote = await svc.entities.Quote.get(quote_id);
    if (!quote) return Response.json({ error: 'Processo não encontrado' }, { status: 404 });

    const isOwner = quote.salesperson_email === user.email;
    const isAssignedOperator = quote.operator_email === user.email;
    const isAssignedTransmission = quote.transmission_operator_email === user.email;

    switch (action) {
      case 'send_to_quotation': {
        if (quote.status !== 'cadastrando') return Response.json({ error: 'Processo não está em cadastro.' }, { status: 400 });
        if (!isOwner && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        if (!quote.client_name || !quote.type) return Response.json({ error: 'Preencha cliente e ramo antes de enviar.' }, { status: 400 });
        // Todo processo enviado para cotação vai para a fila de "Cotações
        // Solicitadas" (aguardando_atribuicao), sem operador vinculado. O operador
        // deve pegar o processo na fila (assign_to_me) para iniciar a cotação,
        // garantindo o passo explícito de atribuição — mesmo quem criou o processo.
        await updateQuote(svc, quote, user, {
          status: 'aguardando_atribuicao',
          operator_email: '',
          operator_name: '',
          sent_to_operator_at: now(),
        });
        await addTimeline(svc, quote, user, 'cotacao_enviada', 'Vendedor enviou o processo para a fila de atribuição', 'cadastrando', 'aguardando_atribuicao');
        return Response.json({ success: true });
      }

      case 'assign_to_me': {
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        // Aceita processos na fila (sem operador) e também processos que já estão
        // com o próprio operador — estado que pode existir quando o processo volta
        // para a fila sem limpar o operador (ex.: arraste no Kanban). Só bloqueia
        // o que está atribuído a OUTRO operador.
        const mineAlready = quote.operator_email === user.email;
        if (quote.status !== 'aguardando_atribuicao' && quote.status !== 'atribuida_operador') {
          return Response.json({ error: 'Este processo não está na fila de atribuição.' }, { status: 409 });
        }
        if (quote.operator_email && !mineAlready) {
          return Response.json({ error: 'Este processo já foi atribuído a outro operador.' }, { status: 409 });
        }
        // Atribui o processo ao operador (atribuida_operador). O processo sai da
        // fila de "Cotações Solicitadas" e entra em "Em Cotação" como atribuído.
        // O operador então clica em "Iniciar Cotação" (start_quotation) para
        // efetivamente iniciar a cotação (em_cotacao).
        const assignedAt = now();
        await svc.entities.Quote.updateMany(
          { id: quote_id, status: quote.status },
          { $set: { operator_email: user.email, operator_name: displayName(user), status: 'atribuida_operador', assigned_at: assignedAt } }
        );
        const check = await svc.entities.Quote.get(quote_id);
        if (check.operator_email !== user.email) {
          return Response.json({ error: 'Este processo já foi atribuído a outro operador.' }, { status: 409 });
        }
        await svc.entities.AuditLog.create({
          entity_type: 'quote', entity_id: quote_id, record_label: `Processo nº ${quote.process_number}`,
          action: 'update', changed_fields: ['operator_email', 'status', 'assigned_at'],
          previous_values: { operator_email: quote.operator_email || null, status: quote.status, assigned_at: quote.assigned_at || null },
          new_values: { operator_email: user.email, status: 'atribuida_operador', assigned_at: assignedAt },
          user_email: user.email, user_name: displayName(user),
        });
        await addTimeline(svc, quote, user, 'operador_atribuido', `${displayName(user)} assumiu o processo`, 'aguardando_atribuicao', 'atribuida_operador');
        await notify(svc, quote.salesperson_email, 'Operador atribuído', `O processo nº ${quote.process_number} foi atribuído a ${displayName(user)}. Clique em "Iniciar Cotação" para começar.`, `/quote-process?id=${quote_id}`, quote.reseller_id);
        return Response.json({ success: true });
      }

      case 'manual_assign': {
        // Operador pode assumir um processo livre (ou que já é dele) e devolvê-lo à
        // fila. Atribuir a um terceiro continua restrito ao master ou ao operador
        // já responsável pelo processo.
        const canTakeOwn = isOperator && (!quote.operator_email || quote.operator_email === user.email);
        if (!isMaster && !isAssignedOperator && !canTakeOwn) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const raw = ('' + (body.operator_email || '')).trim();
        if (!isMaster && raw && raw !== 'self' && raw !== 'fila' && raw !== user.email) {
          return Response.json({ error: 'Sem permissão para atribuir a outro operador.' }, { status: 403 });
        }
        let operator_email, operator_name;
        if (!raw || raw === 'fila') {
          // Mantém/retorna o processo para a fila de atribuição (sem operador vinculado).
          operator_email = ''; operator_name = '';
        } else if (raw === 'self') {
          operator_email = user.email;
          operator_name = displayName(user);
        } else {
          operator_email = raw;
          operator_name = body.operator_name || raw;
        }
        const newStatus = operator_email
          ? (quote.status === 'aguardando_atribuicao' ? 'atribuida_operador' : quote.status)
          : (quote.status === 'atribuida_operador' ? 'aguardando_atribuicao' : quote.status);
        await updateQuote(svc, quote, user, {
          operator_email, operator_name,
          status: newStatus,
          priority: body.priority || quote.priority,
          sla_hours: body.sla_hours || quote.sla_hours,
          ...(operator_email ? { assigned_at: now() } : {}),
        });
        const tlMsg = operator_email
          ? `${displayName(user)} designou ${operator_name} como operador responsável`
          : `${displayName(user)} devolveu o processo para a fila de atribuição`;
        await addTimeline(svc, quote, user, 'atribuicao_manual', tlMsg, quote.status, newStatus);
        if (operator_email && operator_email !== user.email) await notify(svc, operator_email, 'Processo transferido para você', `${displayName(user)} designou você como operador do processo nº ${quote.process_number}.`, `/quote-process?id=${quote_id}`, quote.reseller_id);
        return Response.json({ success: true });
      }

      case 'start_quotation': {
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        if (quote.status !== 'atribuida_operador') return Response.json({ error: 'Processo não está pronto para iniciar cotação.' }, { status: 400 });
        await updateQuote(svc, quote, user, { status: 'em_cotacao', quotation_started_at: now() });
        await addTimeline(svc, quote, user, 'cotacao_iniciada', 'Operador iniciou a cotação', 'atribuida_operador', 'em_cotacao');
        return Response.json({ success: true });
      }

      case 'request_pendency': {
        const { target_email, pendency_type, description, documents_needed, priority, due_date, attachment_url, stage } = body;
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const isTransmission = stage === 'transmissao';
        if (!isOperator && !isTransmission) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        await svc.entities.QuotePendency.create({
          quote_id, process_number: quote.process_number, requested_by_email: user.email, target_email,
          pendency_type, description, documents_needed, priority: priority || 'media', due_date, attachment_url, stage: isTransmission ? 'transmissao' : 'cotacao',
        });
        await updateQuote(svc, quote, user, { status: isTransmission ? 'pendencia_transmissao' : 'pendencia_informacoes' });
        await addTimeline(svc, quote, user, 'pendencia_solicitada', `Pendência solicitada: ${description}`, quote.status, isTransmission ? 'pendencia_transmissao' : 'pendencia_informacoes');
        await notify(svc, target_email, 'Pendência no processo', `Pendência registrada no processo nº ${quote.process_number}: ${description}`, `/quote-process?id=${quote_id}`, quote.reseller_id);
        return Response.json({ success: true });
      }

      case 'respond_pendency': {
        const { pendency_id, response, response_attachment_url } = body;
        const pendency = await svc.entities.QuotePendency.get(pendency_id);
        if (!pendency) return Response.json({ error: 'Pendência não encontrada.' }, { status: 404 });
        if (pendency.quote_id !== quote_id) return Response.json({ error: 'Pendência não pertence a este processo.' }, { status: 403 });
        if (pendency.target_email !== user.email && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        await svc.entities.QuotePendency.update(pendency_id, { status: 'respondida', response, response_attachment_url });
        const backStatus = pendency.stage === 'transmissao' ? 'atribuida_transmissao' : 'atribuida_operador';
        await updateQuote(svc, quote, user, { status: backStatus });
        await addTimeline(svc, quote, user, 'pendencia_respondida', 'Pendência respondida', quote.status, backStatus);
        await notify(svc, pendency.requested_by_email, 'Pendência respondida', `A pendência do processo nº ${quote.process_number} foi respondida.`, `/quote-process?id=${quote_id}`, quote.reseller_id);
        return Response.json({ success: true });
      }

      case 'add_proposal': {
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const p = body.proposal || {};
        const proposal = await svc.entities.Proposal.create({
          ...p, quote_id, process_number: quote.process_number, created_by_email: user.email,
          salesperson_email: quote.salesperson_email || '', preposto_email: quote.preposto_email || '',
        });
        await addTimeline(svc, quote, user, 'proposta_cadastrada', `Proposta adicionada: ${p.insurer || '-'}`, quote.status, quote.status);
        await syncPresentedPremiumToOpp(svc, quote);
        return Response.json({ success: true, proposal });
      }

      case 'edit_proposal': {
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const { proposal_id, proposal } = body;
        if (!proposal_id) return Response.json({ error: 'proposal_id obrigatório.' }, { status: 400 });
        const existing = await svc.entities.Proposal.get(proposal_id);
        if (!existing || existing.quote_id !== quote_id) return Response.json({ error: 'Proposta inválida.' }, { status: 400 });
        // Preserva os vínculos de RLS (vendedor/preposto) já carimbados no registro original,
        // para que a edição não desvincule PDFs da proposta do vendedor/preposto responsável.
        await svc.entities.Proposal.update(proposal_id, {
          ...proposal,
          salesperson_email: existing.salesperson_email,
          preposto_email: existing.preposto_email,
        });
        await addTimeline(svc, quote, user, 'proposta_editada', `Proposta editada: ${proposal?.insurer || existing.insurer || '-'}`, quote.status, quote.status);
        await syncPresentedPremiumToOpp(svc, quote);
        return Response.json({ success: true });
      }

      case 'set_insurer_negotiation': {
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const { active, note } = body;
        if (active) {
          if (!['em_cotacao', 'pendencia_informacoes', 'revisao_solicitada'].includes(quote.status)) {
            return Response.json({ error: 'Processo não está em cotação.' }, { status: 400 });
          }
          await updateQuote(svc, quote, user, {
            status: 'em_negociacao_seguradora',
            status_before_insurer_negotiation: quote.status,
            insurer_negotiation_note: note || '',
            insurer_negotiation_since: now(),
          });
          await addTimeline(svc, quote, user, 'negociacao_seguradora_iniciada', `Operador marcou o processo como em negociação com a seguradora${note ? `: ${note}` : ''}`, quote.status, 'em_negociacao_seguradora');
        } else {
          if (quote.status !== 'em_negociacao_seguradora') {
            return Response.json({ error: 'Processo não está em negociação com a seguradora.' }, { status: 400 });
          }
          const backStatus = quote.status_before_insurer_negotiation || 'em_cotacao';
          await updateQuote(svc, quote, user, {
            status: backStatus,
            status_before_insurer_negotiation: '',
            insurer_negotiation_note: '',
            insurer_negotiation_since: '',
          });
          await addTimeline(svc, quote, user, 'negociacao_seguradora_encerrada', 'Operador retomou a cotação (negociação com a seguradora encerrada)', 'em_negociacao_seguradora', backStatus);
        }
        return Response.json({ success: true });
      }

      case 'send_to_vendor': {
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const proposals = await svc.entities.Proposal.filter({ quote_id });
        if (proposals.length === 0) return Response.json({ error: 'Adicione ao menos uma proposta antes de enviar.' }, { status: 400 });
        await updateQuote(svc, quote, user, { status: 'enviada_vendedor', sent_to_vendor_at: now(), insurer_negotiation_note: '', insurer_negotiation_since: '' });
        await addTimeline(svc, quote, user, 'enviada_vendedor', 'Cotação finalizada e enviada ao vendedor', quote.status, 'enviada_vendedor');
        await notify(svc, quote.salesperson_email, 'Cotação pronta', `A cotação do processo nº ${quote.process_number} foi finalizada e enviada para você. Acesse o processo para consultar as propostas.`, `/quote-process?id=${quote_id}`, quote.reseller_id);
        return Response.json({ success: true });
      }

      case 'mark_presented': {
        if (!isOwner && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        await updateQuote(svc, quote, user, { status: 'em_negociacao' });
        await addTimeline(svc, quote, user, 'proposta_apresentada', 'Vendedor apresentou a proposta ao cliente', quote.status, 'em_negociacao');
        return Response.json({ success: true });
      }

      case 'request_revision': {
        if (!isOwner && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const { description } = body;
        await svc.entities.QuotePendency.create({ quote_id, process_number: quote.process_number, requested_by_email: user.email, target_email: quote.operator_email, pendency_type: 'revisao', description, priority: 'alta', stage: 'cotacao' });
        await updateQuote(svc, quote, user, { status: 'revisao_solicitada' });
        await addTimeline(svc, quote, user, 'revisao_solicitada', `Revisão solicitada: ${description}`, quote.status, 'revisao_solicitada');
        await notify(svc, quote.operator_email, 'Revisão solicitada', `O vendedor solicitou revisão no processo nº ${quote.process_number}.`, `/quote-process?id=${quote_id}`, quote.reseller_id);
        return Response.json({ success: true });
      }

      case 'mark_lost': {
        if (!isOwner && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        await updateQuote(svc, quote, user, { status: 'negocio_perdido', lost_reason: body.reason || '' });
        await addTimeline(svc, quote, user, 'negocio_perdido', `Negócio perdido: ${body.reason || '-'}`, quote.status, 'negocio_perdido');
        return Response.json({ success: true });
      }

      case 'close_negotiation': {
        if (!isOwner && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const { proposal_id } = body;
        const proposal = await svc.entities.Proposal.get(proposal_id);
        if (!proposal || proposal.quote_id !== quote_id) return Response.json({ error: 'Proposta inválida.' }, { status: 400 });
        await updateQuote(svc, quote, user, {
          status: 'dados_fechamento_pendente',
          accepted_proposal_id: proposal_id,
          negotiation_closed_at: now(),
          closed_insurer: proposal.insurer,
          net_premium: proposal.net_premium,
          total_premium: proposal.total_premium,
          commission_rate_worked: proposal.commission_rate,
          worked_commission: proposal.commission_value,
        });
        await addTimeline(svc, quote, user, 'negociacao_fechada', `Negociação fechada com ${proposal.insurer}`, quote.status, 'negociacao_fechada');
        await addTimeline(svc, quote, user, 'fechamento_iniciado', 'Tela de fechamento liberada', 'negociacao_fechada', 'dados_fechamento_pendente');
        return Response.json({ success: true });
      }

      case 'save_closing_data': {
        if (!isOwner && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        await updateQuote(svc, quote, user, { closing: body.closing || {}, closing_documents: body.closing_documents || quote.closing_documents || [] });
        await addTimeline(svc, quote, user, 'fechamento_salvo', 'Dados de fechamento salvos', quote.status, quote.status);
        return Response.json({ success: true });
      }

      case 'send_to_transmission': {
        if (!isOwner && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const closing = body.closing || quote.closing || {};
        if (!closing.insured_name || !closing.insured_document || !closing.coverage_start) {
          return Response.json({ error: 'Preencha os dados obrigatórios do segurado e vigência.' }, { status: 400 });
        }
        await updateQuote(svc, quote, user, {
          closing, closing_documents: body.closing_documents || quote.closing_documents || [],
          status: 'aguardando_transmissao', sent_to_transmission_at: now(),
        });
        await addTimeline(svc, quote, user, 'enviada_transmissao', 'Processo enviado para a fila de transmissão', quote.status, 'aguardando_transmissao');
        return Response.json({ success: true });
      }

      case 'assign_transmission_to_me': {
        if (!isOperator && !isOwner) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        if (quote.status !== 'aguardando_transmissao' || quote.transmission_operator_email) {
          return Response.json({ error: 'Este processo já foi atribuído a outro operador.' }, { status: 409 });
        }
        await svc.entities.Quote.updateMany(
          { id: quote_id, status: 'aguardando_transmissao' },
          { $set: { transmission_operator_email: user.email, transmission_operator_name: displayName(user), status: 'atribuida_transmissao', transmission_assigned_at: now() } }
        );
        const check = await svc.entities.Quote.get(quote_id);
        if (check.transmission_operator_email !== user.email) {
          return Response.json({ error: 'Este processo já foi atribuído a outro operador.' }, { status: 409 });
        }
        await svc.entities.AuditLog.create({
          entity_type: 'quote', entity_id: quote_id, record_label: `Processo nº ${quote.process_number}`,
          action: 'update', changed_fields: ['transmission_operator_email', 'status'],
          previous_values: { transmission_operator_email: quote.transmission_operator_email || null, status: quote.status },
          new_values: { transmission_operator_email: user.email, status: 'atribuida_transmissao' },
          user_email: user.email, user_name: displayName(user),
        });
        await addTimeline(svc, quote, user, 'transmissao_atribuida', `${displayName(user)} assumiu a transmissão`, 'aguardando_transmissao', 'atribuida_transmissao');
        return Response.json({ success: true });
      }

      case 'manual_assign_transmission': {
        if (!isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const { operator_email, operator_name } = body;
        await updateQuote(svc, quote, user, { transmission_operator_email: operator_email, transmission_operator_name: operator_name, status: 'atribuida_transmissao', transmission_assigned_at: now() });
        await addTimeline(svc, quote, user, 'atribuicao_manual_transmissao', `${displayName(user)} atribuiu manualmente a transmissão a ${operator_name}`, quote.status, 'atribuida_transmissao');
        return Response.json({ success: true });
      }

      case 'start_transmission': {
        if (!isAssignedTransmission && !isMaster && !isOwner) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        await updateQuote(svc, quote, user, { status: 'em_transmissao', transmission_started_at: now() });
        await addTimeline(svc, quote, user, 'transmissao_iniciada', 'Operador iniciou a transmissão', quote.status, 'em_transmissao');
        return Response.json({ success: true });
      }

      case 'mark_transmitted': {
        if (!isAssignedTransmission && !isMaster && !isOwner) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const transmission_data = { ...(quote.transmission_data || {}), ...(body.transmission_data || {}) };
        await updateQuote(svc, quote, user, { status: 'transmitida', transmitted_at: now(), transmission_data });
        await addTimeline(svc, quote, user, 'transmitida', 'Proposta transmitida à seguradora', quote.status, 'transmitida');
        return Response.json({ success: true });
      }

      case 'mark_policy_issued': {
        if (!isAssignedTransmission && !isMaster && !isOwner) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        if (quote.status !== 'transmitida' && !isMaster) return Response.json({ error: 'Processo ainda não foi marcado como transmitido.' }, { status: 400 });
        // Valores financeiros vêm sempre dos dados já aprovados no fechamento da negociação
        // (quote.net_premium / quote.worked_commission), nunca de entrada livre do operador,
        // para impedir a criação de comissões fraudulentas.
        const t = { ...(quote.transmission_data || {}), ...(body.transmission_data || {}) };
        delete t.final_net_premium;
        delete t.final_commission;
        await updateQuote(svc, quote, user, { status: 'apolice_emitida', policy_issued_at: now(), transmission_data: t });
        await addTimeline(svc, quote, user, 'apolice_emitida', `Apólice nº ${t.policy_number || '-'} emitida`, quote.status, 'apolice_emitida');

        if (t.policy_number) {
          const closing = quote.closing || {};
          // Vincula a nova apólice à negociação de origem (Quote), para que a
          // Gestão de Apólices enxergue o processo original e o Dashboard/Comissões
          // consigam agregar produção pelo mesmo fecho. grupo_id é carimbado aqui,
          // derivado da revenda, para a RLS de grupo já valer desde a emissão.
          const grupo_id = await resolveGrupoId(svc, quote, quote.reseller_id);
          const policy = await svc.entities.Policy.create({
            policy_number: t.policy_number,
            process_number: quote.process_number || '',
            quote_id: quote.id,
            insurer: quote.closed_insurer || quote.insurer,
            insurance_line: quote.type,
            premium: quote.net_premium || 0,
            net_premium: quote.net_premium || 0,
            start_date: t.coverage_start || closing.coverage_start || '',
            end_date: t.coverage_end || closing.coverage_end || '',
            client_id: quote.client_id || '',
            client_name: quote.client_name,
            reseller_id: quote.reseller_id,
            grupo_id,
            salesperson_email: quote.salesperson_email,
            salesperson_name: quote.salesperson_name || '',
            // Prepostos do processo carimbados na apólice: é o que permite cada
            // preposto enxergar (RLS) as apólices em que participa.
            ...prepostoFieldsFromQuote(quote),
            status: 'active',
            commission_rate: quote.commission_rate_worked || 0,
            commission_value: quote.worked_commission || 0,
            // Propaga todos os anexos do processo (cadastro + transmissão) para a apólice,
            // ao invés de só o policy_pdf — garante que os PDFs anexados não fiquem órfãos.
            documents: aggregateQuoteDocuments(quote, t),
          });
          await svc.entities.Commission.create({
            policy_id: policy.id,
            policy_number: t.policy_number,
            client_name: quote.client_name,
            insurer: quote.closed_insurer || quote.insurer,
            insurance_line: quote.type,
            premium: quote.net_premium || 0,
            commission_rate: quote.commission_rate_worked || 0,
            gross_commission: quote.worked_commission || 0,
            tax_value: 0,
            commission_value: quote.worked_commission || 0,
            reseller_commission: 0,
            status: 'expected',
            reseller_id: quote.reseller_id,
            grupo_id,
            salesperson_email: quote.salesperson_email,
            month_reference: new Date().toISOString().slice(0, 7),
          });
        }
        return Response.json({ success: true });
      }

      case 'assign_preposto': {
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const { preposto_id, preposto_email, preposto_name, preposto_revenda_id, preposto_revenda_name } = body;
        await updateQuote(svc, quote, user, {
          preposto_id: preposto_id || '',
          preposto_email: preposto_email || '',
          preposto_name: preposto_name || '',
          preposto_revenda_id: preposto_revenda_id || '',
          preposto_revenda_name: preposto_revenda_name || '',
        });
        // Propostas já cadastradas guardam seu próprio preposto_email para fins de RLS;
        // atualiza também os registros existentes para que o novo preposto enxergue os PDFs anexados.
        await svc.entities.Proposal.updateMany({ quote_id }, { $set: { preposto_email: preposto_email || '' } });
        const label = [preposto_name || preposto_email, preposto_revenda_name].filter(Boolean).join(' / '); // preposto_name já vem com nome de exibição correto do frontend
        await addTimeline(svc, quote, user, 'preposto_vinculado', label ? `Prepostos vinculados: ${label}` : 'Prepostos removidos do processo', quote.status, quote.status);
        if (preposto_email) await notify(svc, preposto_email, 'Processo vinculado a você', `Você foi vinculado como preposto vendedor do processo nº ${quote.process_number}.`, `/quote-process?id=${quote_id}`, quote.reseller_id);
        return Response.json({ success: true });
      }

      // Vendedor e revenda do processo são definidos em um único lugar (cabeçalho).
      // O responsável pode ser um vendedor, um preposto sem cadastro (preposto_id) ou a
      // própria revenda (e-mail e nome dela), quando não há vendedor exclusivo.
      case 'reassign_salesperson': {
        if (!isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const { salesperson_email, salesperson_name, preposto_id, reseller_id } = body;
        const changingVendedor = salesperson_email !== undefined || preposto_id !== undefined;
        if (!changingVendedor && !reseller_id) return Response.json({ error: 'Selecione um vendedor ou uma revenda.' }, { status: 400 });
        if (changingVendedor && !salesperson_email && !preposto_id) return Response.json({ error: 'Selecione um vendedor.' }, { status: 400 });
        const reseller = reseller_id ? (await svc.entities.Reseller.filter({ id: reseller_id }))?.[0] : null;
        if (reseller_id && !reseller) return Response.json({ error: 'Revenda não encontrada.' }, { status: 400 });

        const changes = {};
        if (changingVendedor) {
          Object.assign(changes, {
            salesperson_email: salesperson_email || '',
            salesperson_name: salesperson_name || salesperson_email || '',
            // O preposto só permanece vinculado quando ele é o próprio responsável escolhido.
            preposto_id: preposto_id || '',
            preposto_email: preposto_id ? (salesperson_email || '') : '',
            preposto_name: preposto_id ? (salesperson_name || '') : '',
          });
        }
        if (reseller) {
          // O grupo acompanha a revenda (RLS de grupo); o nome fica gravado no processo
          // para apresentações e relatórios que não consultam o cadastro da revenda.
          Object.assign(changes, {
            reseller_id: reseller.id,
            grupo_id: reseller.grupo_id || '',
            preposto_revenda_id: reseller.id,
            preposto_revenda_name: reseller.name || '',
          });
        }
        await updateQuote(svc, quote, user, changes);

        const parts = [];
        if (changingVendedor) {
          // Propostas já cadastradas guardam vendedor/preposto próprios para fins de RLS;
          // sem isso, o novo vendedor não consegue visualizar PDFs de propostas anexadas antes da troca.
          await svc.entities.Proposal.updateMany({ quote_id }, { $set: { salesperson_email: changes.salesperson_email, preposto_email: changes.preposto_email } });
          parts.push(`o vendedor responsável para ${changes.salesperson_name}`);
        }
        if (reseller && reseller.id !== quote.reseller_id) parts.push(`a revenda para ${reseller.name}`);
        if (parts.length > 0) {
          await addTimeline(svc, quote, user, changingVendedor ? 'vendedor_alterado' : 'revenda_alterada', `${displayName(user)} alterou ${parts.join(' e ')}`, quote.status, quote.status);
        }
        if (changingVendedor && changes.salesperson_email && changes.salesperson_email !== user.email) {
          await notify(svc, changes.salesperson_email, 'Processo atribuído a você', `Você foi definido como vendedor responsável pelo processo nº ${quote.process_number}.`, `/quote-process?id=${quote_id}`, changes.reseller_id || quote.reseller_id);
        }
        return Response.json({ success: true });
      }

      case 'cancel': {
        if (!isMaster && !isOwner && !isAssignedOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        await updateQuote(svc, quote, user, { status: 'cancelada', lost_reason: body.reason || '' });
        await addTimeline(svc, quote, user, 'processo_cancelado', `Processo encerrado (sem retorno): ${body.reason || '-'}`, quote.status, 'cancelada');
        return Response.json({ success: true });
      }

      case 'force_finalize': {
        if (quote.status === 'cancelada') return Response.json({ error: 'Processo já está finalizado.' }, { status: 400 });
        await updateQuote(svc, quote, user, { status: 'cancelada', status_before_finalize: quote.status, lost_reason: body.reason || 'Processo finalizado manualmente (criado de forma errada)' });
        await addTimeline(svc, quote, user, 'processo_finalizado_manual', `${displayName(user)} finalizou manualmente o processo${body.reason ? `: ${body.reason}` : ''}`, quote.status, 'cancelada');
        return Response.json({ success: true });
      }

      case 'mark_effectuated': {
        if (!isOwner && !isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        if (['cancelada', 'negocio_perdido'].includes(quote.status)) return Response.json({ error: 'Processo encerrado não pode ser efetivado.' }, { status: 400 });
        const {
          client_name, insured_email, insured_phone, payment_method, installments_count, closing_coverage_start, closed_documents, type, insurer, origem, net_premium, total_premium, commission_rate, policy_number,
          preposto1_vendedor_email, preposto1_vendedor_name, preposto1_revenda_id, preposto1_revenda_name,
          preposto2_vendedor_email, preposto2_vendedor_name, preposto2_revenda_id, preposto2_revenda_name,
          salesperson_email: body_sp_email, salesperson_name: body_sp_name, reseller_id: body_reseller_id,
          preposto_id: body_preposto_id, preposto_email: body_preposto_email, preposto_name: body_preposto_name,
        } = body;
        const rate = (commission_rate !== undefined && commission_rate !== null && commission_rate !== '') ? commission_rate : quote.commission_rate_worked;
        if (!client_name || !net_premium || !total_premium || !rate) {
          return Response.json({ error: 'Preencha nome do segurado, prêmio líquido, prêmio total e comissão (%). A comissão deve ser definida por um operador.' }, { status: 400 });
        }
        // Seguradora e tipo (novo/renovação) são obrigatórios no fechamento.
        if (!insurer || !String(insurer).trim()) {
          return Response.json({ error: 'Informe a seguradora antes de registrar o fechamento.' }, { status: 400 });
        }
        if (!origem || !['novo_negocio', 'renovacao_carteira'].includes(origem)) {
          return Response.json({ error: 'Informe se o seguro é Novo ou Renovação antes de registrar o fechamento.' }, { status: 400 });
        }
        // Barreira de fechamento: vendedor de fato + revenda são obrigatórios. Sem isso, registros
        // podiam ficar atribuídos ao operador, deturpando comissões/relatórios (caso 112/113/117).
        const eff_sp_email = (body_sp_email || quote.salesperson_email || '').trim();
        const eff_sp_name = (body_sp_name || quote.salesperson_name || '').trim();
        const eff_reseller_id = (body_reseller_id || quote.reseller_id || '').trim();
        // Preposto responsável sem cadastro na plataforma: vinculado por ID, permite
        // registrar fechamento em nome de vendedores sem conta (salesperson_email vazio).
        const eff_preposto_id = (body_preposto_id || quote.preposto_id || '').trim();
        const eff_preposto_email = (body_preposto_email || quote.preposto_email || '').trim();
        const eff_preposto_name = (body_preposto_name || quote.preposto_name || '').trim();
        if (!eff_sp_email && !eff_preposto_id) return Response.json({ error: 'Informe o vendedor responsável antes de registrar o fechamento.' }, { status: 400 });
        if (!eff_reseller_id) return Response.json({ error: 'Informe a revenda do vendedor antes de registrar o fechamento.' }, { status: 400 });
        const eff_grupo_id = (await resolveGrupoId(svc, quote, eff_reseller_id)) || quote.grupo_id || '';

        const worked_commission = Math.round(net_premium * rate) / 100;
        const wasEffectuated = quote.status === 'negocio_efetivado';
        const spChanged = eff_sp_email !== quote.salesperson_email || eff_reseller_id !== quote.reseller_id;
        await updateQuote(svc, quote, user, {
          status: 'negocio_efetivado',
          client_name, insured_email: insured_email || '', insured_phone: insured_phone || '',
          payment_method: payment_method || quote.payment_method,
          installments_count: installments_count || quote.installments_count,
          closing_coverage_start: closing_coverage_start || quote.closing_coverage_start || '',
          // Data em que o negócio foi efetivado pela primeira vez, preservada em edições posteriores —
          // distinta da vigência (closing_coverage_start), usada para filtros de período em Fechamentos/Relatórios.
          effectuated_at: quote.effectuated_at || now(),
          closed_documents: closed_documents || quote.closed_documents || [],
          type: type || quote.type, closed_insurer: insurer || quote.closed_insurer || quote.insurer, origem,
          net_premium, total_premium, commission_rate_worked: rate, worked_commission,
          // Carimba o vendedor/revenda/grupo efetivos no ato do fechamento (barreira).
          salesperson_email: eff_sp_email, salesperson_name: eff_sp_name || eff_sp_email,
          reseller_id: eff_reseller_id, grupo_id: eff_grupo_id,
          preposto_id: eff_preposto_id, preposto_email: eff_preposto_email, preposto_name: eff_preposto_name,
          preposto1_vendedor_email: preposto1_vendedor_email || '', preposto1_vendedor_name: preposto1_vendedor_name || '',
          preposto1_revenda_id: preposto1_revenda_id || '', preposto1_revenda_name: preposto1_revenda_name || '',
          preposto2_vendedor_email: preposto2_vendedor_email || '', preposto2_vendedor_name: preposto2_vendedor_name || '',
          preposto2_revenda_id: preposto2_revenda_id || '', preposto2_revenda_name: preposto2_revenda_name || '',
          transmission_data: policy_number ? { ...(quote.transmission_data || {}), policy_number } : quote.transmission_data,
        });
        if (spChanged) {
          await addTimeline(svc, quote, user, 'vendedor_revenda_vinculado_fechamento', `Vinculação de fechamento definida: vendedor ${eff_sp_name || eff_sp_email} · revenda ${eff_reseller_id}`, quote.status, 'negocio_efetivado');
        }
        await addTimeline(svc, quote, user, wasEffectuated ? 'fechamento_atualizado' : 'negocio_efetivado', wasEffectuated ? `${displayName(user)} atualizou os dados de fechamento` : `${displayName(user)} registrou o fechamento do negócio`, quote.status, 'negocio_efetivado');

        // Negócios efetivados diretamente (sem passar pela transmissão formal) também devem gerar
        // um registro de Comissão, para que a aba Comissões e os relatórios financeiros os contabilizem.
        // Usa os valores efetivos (vendedor/revenda/grupo) definidos na barreira de fechamento.
        const existingCommissions = await svc.entities.Commission.filter({ policy_number: quote.process_number });
        const commissionData = {
          policy_id: quote.id,
          policy_number: quote.process_number,
          client_name,
          insurer: insurer || quote.closed_insurer || quote.insurer,
          insurance_line: type || quote.type,
          premium: net_premium,
          commission_rate: rate,
          gross_commission: worked_commission,
          tax_value: 0,
          commission_value: worked_commission,
          reseller_commission: 0,
          status: 'expected',
          reseller_id: eff_reseller_id,
          grupo_id: eff_grupo_id,
          salesperson_email: eff_sp_email,
          month_reference: new Date().toISOString().slice(0, 7),
        };
        if (existingCommissions[0]) {
          await svc.entities.Commission.update(existingCommissions[0].id, commissionData);
        } else {
          await svc.entities.Commission.create(commissionData);
        }

        // Propaga o nome (cliente), vendedor, valores e vigência cadastrados no fechamento
        // para a apólice vinculada (caso já tenha sido emitida), mantendo a apólice sempre
        // sincronizada com o que foi preenchido no fechamento.
        let linkedPolicies = await svc.entities.Policy.filter({ quote_id: quote.id });
        if (!linkedPolicies || linkedPolicies.length === 0) {
          linkedPolicies = await svc.entities.Policy.filter({ policy_number: quote.process_number });
        }
        for (const pol of (linkedPolicies || [])) {
          // Garante que a apólice herdada continue vinculada ao processo original
          // (process_number + quote_id) mesmo em Policies importadas diretamente,
          // e que o grupo_id esteja carimbado para a RLS de grupo.
          await svc.entities.Policy.update(pol.id, {
            client_name,
            process_number: pol.process_number || quote.process_number || '',
            quote_id: pol.quote_id || quote.id,
            salesperson_email: eff_sp_email || pol.salesperson_email,
            salesperson_name: eff_sp_name || pol.salesperson_name || pol.salesperson_name,
            reseller_id: eff_reseller_id || pol.reseller_id,
            insurer: insurer || quote.closed_insurer || quote.insurer || pol.insurer,
            insurance_line: type || quote.type || pol.insurance_line,
            net_premium: net_premium || pol.net_premium,
            premium: total_premium || net_premium || pol.premium,
            commission_rate: rate,
            commission_value: worked_commission,
            grupo_id: pol.grupo_id || eff_grupo_id || '',
            start_date: closing_coverage_start || quote.closing_coverage_start || pol.start_date,
            // Mantém a apólice vinculada sincronizada com os anexos do processo ao
            // reeditar o fechamento (união sem duplicar, preserva URLs já existentes).
            documents: Array.from(new Set([...(pol.documents || []), ...aggregateQuoteDocuments(quote, quote.transmission_data || {})])),
          });
        }

        return Response.json({ success: true });
      }

      case 'reopen': {
        if (quote.status !== 'cancelada') return Response.json({ error: 'Processo não está finalizado.' }, { status: 400 });
        const backStatus = quote.status_before_finalize || 'cadastrando';
        await updateQuote(svc, quote, user, { status: backStatus, status_before_finalize: '', lost_reason: '' });
        await addTimeline(svc, quote, user, 'processo_reaberto', `${displayName(user)} reabriu o processo`, 'cancelada', backStatus);
        return Response.json({ success: true });
      }

      // Reabre um negócio perdido (negocio_perdido) para recontato — volta o processo
      // para negociação, preservando todo o histórico. Usado na aba "Renovações Perdidas".
      case 'reopen_lost': {
        if (!isOwner && !isMaster) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        if (quote.status !== 'negocio_perdido') return Response.json({ error: 'Apenas negócios perdidos podem ser reabertos para recontato.' }, { status: 400 });
        await updateQuote(svc, quote, user, { status: 'em_negociacao', lost_reason: '' });
        await addTimeline(svc, quote, user, 'recontato_aberto', `${displayName(user)} reabriu o negócio perdido para recontato`, 'negocio_perdido', 'em_negociacao');
        return Response.json({ success: true });
      }

      case 'update_cadastro': {
        // Edita o cadastro do processo (cliente, CPF/CNPJ e ramo) depois que ele já saiu
        // da etapa de cadastro — inclusive depois de fechado. Propaga nome/CPF/ramo para
        // o fechamento, a apólice e a comissão vinculadas, mantendo tudo sincronizado
        // quando o processo foi registrado em nome de PF/PJ errado e precisa ser corrigido.
        if (!isOwner && !isOperator) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
        const { type, client_name, client_cpf_cnpj, details, documents } = body;
        if (!client_name || !String(client_name).trim()) return Response.json({ error: 'Nome do cliente é obrigatório.' }, { status: 400 });

        const changes = {
          type: type || quote.type,
          client_name,
          client_cpf_cnpj: client_cpf_cnpj || '',
          details: details || quote.details,
          documents: documents || quote.documents || [],
        };

        // Sincroniza o nome/documento do segurado no objeto `closing` (quando existir).
        if (quote.closing && typeof quote.closing === 'object' && Object.keys(quote.closing).length > 0) {
          changes.closing = { ...quote.closing, insured_name: client_name, insured_document: client_cpf_cnpj || quote.closing.insured_document || '' };
        }

        await updateQuote(svc, quote, user, changes);

        // Log de auditoria simples e dedicado: registra quem alterou, quando (created_date
        // embutido) e os valores anteriores dos campos centrais do cadastro, sempre que o
        // cadastro é alterado após o fechamento do processo.
        const prevCadastro = { type: quote.type, client_name: quote.client_name, client_cpf_cnpj: quote.client_cpf_cnpj };
        const newCadastro = { type: changes.type, client_name: changes.client_name, client_cpf_cnpj: changes.client_cpf_cnpj };
        const changedCadastro = ['type', 'client_name', 'client_cpf_cnpj'].filter((k) => JSON.stringify(prevCadastro[k]) !== JSON.stringify(newCadastro[k]));
        if (changedCadastro.length > 0) {
          await svc.entities.AuditLog.create({
            entity_type: 'quote',
            entity_id: quote.id,
            record_label: `Processo nº ${quote.process_number} — Cadastro alterado após fechamento`,
            action: 'update',
            changed_fields: changedCadastro,
            previous_values: prevCadastro,
            new_values: newCadastro,
            user_email: user?.email || '',
            user_name: displayName(user),
          });
        }

        // Propaga para apólices vinculadas (por quote_id ou process_number).
        let policies = await svc.entities.Policy.filter({ quote_id: quote.id });
        if (!policies || policies.length === 0) {
          policies = await svc.entities.Policy.filter({ policy_number: quote.process_number });
        }
        for (const pol of (policies || [])) {
          await svc.entities.Policy.update(pol.id, {
            client_name,
            insurance_line: type || quote.type || pol.insurance_line,
          });
        }

        // Propaga para comissões vinculadas (policy_number = process_number).
        const commissions = await svc.entities.Commission.filter({ policy_number: quote.process_number });
        for (const c of (commissions || [])) {
          await svc.entities.Commission.update(c.id, {
            client_name,
            insurance_line: type || quote.type || c.insurance_line,
          });
        }

        await addTimeline(svc, quote, user, 'cadastro_atualizado', `${displayName(user)} atualizou o cadastro do processo${type ? ` (ramo: ${type})` : ''}`, quote.status, quote.status);
        return Response.json({ success: true });
      }

      default: {
        return Response.json({ error: 'Ação desconhecida.' }, { status: 400 });
      }
    }
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});