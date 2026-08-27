import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const now = () => new Date().toISOString();

function displayName(user) {
  if (!user) return 'Usuário';
  return user.nickname || user.display_name || user.full_name || user.email || 'Usuário';
}

function uid(prefix = 'm') {
  return prefix + '_' + Math.random().toString(36).slice(2, 10);
}

// Geração incremental e segura de nº de processo de renovação via Counter.
// Padrão "R000123" — imutável após a criação.
async function nextRenovationNumber(svc) {
  for (let i = 0; i < 10; i++) {
    let counters = await svc.entities.Counter.filter({ name: 'renovation_process_number' });
    let counter = counters[0];
    if (!counter) {
      try {
        counter = await svc.entities.Counter.create({ name: 'renovation_process_number', value: 0 });
      } catch {
        counters = await svc.entities.Counter.filter({ name: 'renovation_process_number' });
        counter = counters[0];
      }
    }
    const current = counter.value || 0;
    const next = current + 1;
    await svc.entities.Counter.updateMany({ id: counter.id, value: current }, { $set: { value: next } });
    const check = await svc.entities.Counter.filter({ id: counter.id });
    if (check[0] && check[0].value === next) {
      return 'R' + String(next).padStart(6, '0');
    }
    await new Promise((r) => setTimeout(r, 60 + Math.random() * 120));
  }
  throw new Error('Não foi possível gerar o número do processo. Tente novamente.');
}

function pushEvent(renovation, evt) {
  const arr = Array.isArray(renovation.timeline) ? [...renovation.timeline] : [];
  arr.unshift({ id: uid('ev'), timestamp: now(), ...evt });
  return arr;
}

// Log de auditoria melhor-esforço: nunca derruba a operação principal se o
// AuditLog quiser restringir entity_type (mantém robustez).
async function safeAudit(svc, renovation, user, action, changed_fields, previous_values, new_values) {
  try {
    await svc.entities.AuditLog.create({
      entity_type: 'renovation',
      entity_id: renovation.id,
      record_label: `Renovação nº ${renovation.process_number}`,
      action,
      changed_fields: changed_fields || [],
      previous_values: previous_values || {},
      new_values: new_values || {},
      user_email: user?.email || '',
      user_name: displayName(user),
    });
  } catch {}
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const svc = base44.asServiceRole;
    const body = await req.json();
    const { action } = body;
    // Módulo isolado: somente Master pode operar Renovações Empresariais.
    if (user.role !== 'master') return Response.json({ error: 'Acesso restrito a Master.' }, { status: 403 });

    if (action === 'create') {
      const process_number = await nextRenovationNumber(svc);
      const renovation = await svc.entities.Renovation.create({
        process_number,
        client_id: body.client_id || '',
        client_name: body.client_name || '',
        client_cpf_cnpj: body.client_cpf_cnpj || '',
        policy_id: body.policy_id || '',
        policy_number: body.policy_number || '',
        insurer: body.insurer || '',
        insurance_line: body.insurance_line || '',
        risk_type: body.risk_type || '',
        premium_current: body.premium_current || 0,
        commission_current: body.commission_current || 0,
        coverage_start: body.coverage_start || '',
        coverage_end: body.coverage_end || '',
        due_date: body.due_date || '',
        prazo_resolucao: body.prazo_resolucao || '',
        etapa: body.etapa || 'planejamento',
        bloqueio: body.bloqueio || 'sem_bloqueio',
        priority: body.priority || 'media',
        status_geral: body.status_geral || 'ativo',
        responsible_email: body.responsible_email || user.email,
        responsible_name: body.responsible_name || displayName(user),
        reseller_id: body.reseller_id || '',
        grupo_id: body.grupo_id || '',
        salesperson_email: body.salesperson_email || '',
        salesperson_name: body.salesperson_name || '',
        notes: body.notes || '',
        next_action: body.next_action || '',
        next_action_date: body.next_action_date || '',
        attachment_url: body.attachment_url || '',
        attachment_name: body.attachment_name || '',
        reminder_date: body.reminder_date || '',
        reminder_email: body.reminder_email || '',
        reminder_sent_at: '',
        mercado_segurador: [],
        qar_items: [],
        comparativo: {},
        timeline: [],
        last_movement_at: now(),
      });
      const timeline = pushEvent(renovation, {
        event_type: 'processo_criado',
        description: `Processo nº ${process_number} criado por ${displayName(user)}`,
        user_email: user.email,
        user_name: displayName(user),
        user_role: user.role || '-',
      });
      await svc.entities.Renovation.update(renovation.id, { timeline });
      await safeAudit(svc, renovation, user, 'create', [], {}, { etapa: renovation.etapa, client_name: renovation.client_name });
      return Response.json({ success: true, renovation: { ...renovation, timeline } });
    }

    const { renovation_id } = body;
    if (!renovation_id) return Response.json({ error: 'renovation_id obrigatório' }, { status: 400 });
    const renovation = await svc.entities.Renovation.get(renovation_id);
    if (!renovation) return Response.json({ error: 'Renovação não encontrada' }, { status: 404 });

    switch (action) {
      case 'update_core': {
        const allowed = [
          'client_id', 'client_name', 'client_cpf_cnpj', 'policy_id', 'policy_number',
          'insurer', 'insurance_line', 'risk_type', 'premium_current', 'commission_current',
          'coverage_start', 'coverage_end', 'due_date', 'prazo_resolucao', 'etapa', 'bloqueio',
          'next_action', 'next_action_date', 'priority', 'status_geral',
          'responsible_email', 'responsible_name', 'notes',
          'salesperson_email', 'salesperson_name',
        ];
        const changes = {};
        for (const k of allowed) if (k in body) changes[k] = body[k];
        let timeline = renovation.timeline || [];
        const evts = [];
        if ('etapa' in changes && changes.etapa !== renovation.etapa) {
          evts.push({ event_type: 'etapa_alterada', description: `Etapa alterada de "${renovation.etapa}" para "${changes.etapa}"` });
        }
        if ('bloqueio' in changes && changes.bloqueio !== renovation.bloqueio) {
          evts.push({ event_type: 'bloqueio_alterado', description: `Bloqueio alterado de "${renovation.bloqueio || 'sem_bloqueio'}" para "${changes.bloqueio}"` });
        }
        if ('status_geral' in changes && changes.status_geral !== renovation.status_geral) {
          evts.push({ event_type: 'status_alterado', description: `Status geral alterado de "${renovation.status_geral}" para "${changes.status_geral}"` });
        }
        if (evts.length === 0 && Object.keys(changes).length > 0) {
          evts.push({ event_type: 'dados_atualizados', description: 'Dados do processo atualizados' });
        }
        for (const e of evts) {
          timeline = pushEvent({ timeline }, { ...e, user_email: user.email, user_name: displayName(user), user_role: user.role || '-' });
        }
        changes.last_movement_at = now();
        changes.timeline = timeline;
        await svc.entities.Renovation.update(renovation_id, changes);
        await safeAudit(svc, renovation, user, 'update',
          Object.keys(changes).filter((k) => !['timeline', 'last_movement_at'].includes(k)),
          Object.fromEntries(Object.keys(changes).map((k) => [k, renovation[k]])),
          changes);
        return Response.json({ success: true });
      }

      case 'add_mercado': {
        const entry = { id: uid('m'), ...body.entry };
        if (entry.status === 'negativa' && !entry.negation_reason) {
          return Response.json({ error: 'Informe o motivo da recusa ao marcar Negativa.' }, { status: 400 });
        }
        const arr = [...(renovation.mercado_segurador || []), entry];
        const timeline = pushEvent(renovation, {
          event_type: 'mercado_adicionado',
          description: `Seguradora adicionada ao mercado: ${entry.insurer_name || '-'}`,
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, { mercado_segurador: arr, timeline, last_movement_at: now() });
        return Response.json({ success: true, mercado_segurador: arr, timeline });
      }

      case 'update_mercado': {
        const idx = (renovation.mercado_segurador || []).findIndex((m) => m.id === body.entry.id);
        if (idx === -1) return Response.json({ error: 'Entrada de mercado não encontrada' }, { status: 404 });
        const arr = [...(renovation.mercado_segurador || [])];
        arr[idx] = { ...arr[idx], ...body.entry, id: arr[idx].id };
        if (arr[idx].status === 'negativa' && !arr[idx].negation_reason) {
          return Response.json({ error: 'Informe o motivo da recusa ao marcar Negativa.' }, { status: 400 });
        }
        const timeline = pushEvent(renovation, {
          event_type: 'mercado_atualizado',
          description: `Mercado segurador atualizado: ${arr[idx].insurer_name || '-'} → ${arr[idx].status || '-'}`,
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, { mercado_segurador: arr, timeline, last_movement_at: now() });
        return Response.json({ success: true, mercado_segurador: arr, timeline });
      }

      case 'remove_mercado': {
        const arr = (renovation.mercado_segurador || []).filter((m) => m.id !== body.entry_id);
        const timeline = pushEvent(renovation, {
          event_type: 'mercado_removido',
          description: `Seguradora removida do mercado`,
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, { mercado_segurador: arr, timeline, last_movement_at: now() });
        return Response.json({ success: true, mercado_segurador: arr, timeline });
      }

      case 'add_qar': {
        const item = { id: uid('q'), version: 1, last_update: now(), ...body.item };
        const arr = [...(renovation.qar_items || []), item];
        const timeline = pushEvent(renovation, {
          event_type: 'qar_adicionado',
          description: `Item de checklist adicionado: ${item.label || item.type || '-'}`,
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, { qar_items: arr, timeline, last_movement_at: now() });
        return Response.json({ success: true, qar_items: arr, timeline });
      }

      case 'update_qar': {
        const idx = (renovation.qar_items || []).findIndex((q) => q.id === body.item.id);
        if (idx === -1) return Response.json({ error: 'Item QAR não encontrado' }, { status: 404 });
        const arr = [...(renovation.qar_items || [])];
        const prev = arr[idx];
        // Versionamento: ao concluir ou trocar arquivo, incrementa a versão e guarda
        // o snapshot da versão anterior no histórico.
        const versionBumped =
          (body.item.status === 'concluido' && prev.status !== 'concluido') ||
          (body.item.file_url && body.item.file_url !== prev.file_url);
        const newVersion = versionBumped ? (prev.version || 1) + 1 : (prev.version || 1);
        const history = [
          ...(prev.history || []),
          { version: prev.version || 1, date: prev.last_update || now(), responsible: prev.responsible_name || prev.responsible_email || '', notes: prev.notes || '' },
        ];
        arr[idx] = { ...prev, ...body.item, id: prev.id, version: newVersion, last_update: now(), history };
        const timeline = pushEvent(renovation, {
          event_type: 'qar_atualizado',
          description: `Item atualizado: ${arr[idx].label || arr[idx].type || '-'} (v${newVersion}) — ${arr[idx].status || '-'}`,
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, { qar_items: arr, timeline, last_movement_at: now() });
        return Response.json({ success: true, qar_items: arr, timeline });
      }

      case 'remove_qar': {
        const arr = (renovation.qar_items || []).filter((q) => q.id !== body.item_id);
        const timeline = pushEvent(renovation, {
          event_type: 'qar_removido',
          description: `Item de checklist removido`,
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, { qar_items: arr, timeline, last_movement_at: now() });
        return Response.json({ success: true, qar_items: arr, timeline });
      }

      case 'set_comparativo': {
        const comp = body.comparativo || {};
        const timeline = pushEvent(renovation, {
          event_type: 'comparativo_definido',
          description: comp.selected_insurer
            ? `Proposta recomendada: ${comp.selected_insurer}`
            : 'Recomendação removida',
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, { comparativo: { ...comp, selected_at: comp.selected_insurer ? now() : '' }, timeline, last_movement_at: now() });
        return Response.json({ success: true, timeline });
      }

      case 'add_event': {
        const timeline = pushEvent(renovation, {
          event_type: body.event_type || 'evento',
          description: body.description || '',
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, { timeline, last_movement_at: now() });
        return Response.json({ success: true, timeline });
      }

      case 'close_renovation': {
        // Fecha a renovação atual (renovado) e cria automaticamente o próximo
        // processo de renovação, com prazo de resolução = fim da nova vigência − 120 dias
        // (reserva de mercado empresarial é passível a partir de D-90 — antecipa para não
        // perder seguradoras para concorrência).
        const new_coverage_end = body.new_coverage_end;
        const new_coverage_start = body.new_coverage_start || '';
        if (!new_coverage_end) return Response.json({ error: 'Informe o fim da nova vigência.' }, { status: 400 });

        const end = new Date(new_coverage_end + 'T00:00:00');
        if (isNaN(end.getTime())) return Response.json({ error: 'Data de fim da vigência inválida.' }, { status: 400 });
        const prazo = new Date(end.getTime() - 120 * 24 * 3600 * 1000);
        const prazo_str = prazo.toISOString().slice(0, 10);

        // Marca a renovação atual como renovada.
        const closedTimeline = pushEvent(renovation, {
          event_type: 'renovacao_fechada',
          description: `Renovação fechada por ${displayName(user)}. Nova vigência: ${new_coverage_start || '—'} → ${new_coverage_end}.`,
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(renovation_id, {
          etapa: 'renovado',
          status_geral: 'renovado',
          bloqueio: 'sem_bloqueio',
          timeline: closedTimeline,
          last_movement_at: now(),
        });

        // Dedup: se já existe um processo ativo para o mesmo cliente na nova vigência,
        // não cria duplicata — retorna o existente.
        if (renovation.client_id) {
          const existing = await svc.entities.Renovation.filter({ client_id: renovation.client_id, due_date: new_coverage_end });
          const dup = (existing || []).find((r) => r.status_geral === 'ativo' && r.id !== renovation_id);
          if (dup) {
            await safeAudit(svc, renovation, user, 'close_renovation', ['etapa', 'status_geral', 'bloqueio'], { etapa: renovation.etapa, status_geral: renovation.status_geral }, { etapa: 'renovado', status_geral: 'renovado' });
            return Response.json({ success: true, already_exists: true, next_process_number: dup.process_number, next_renovation_id: dup.id, next_prazo: prazo_str });
          }
        }

        const process_number = await nextRenovationNumber(svc);
        const nextRen = await svc.entities.Renovation.create({
          process_number,
          client_id: renovation.client_id || '',
          client_name: renovation.client_name || '',
          client_cpf_cnpj: renovation.client_cpf_cnpj || '',
          policy_number: body.new_policy_number || '',
          insurer: body.new_insurer || renovation.insurer || '',
          insurance_line: renovation.insurance_line || '',
          risk_type: renovation.risk_type || '',
          premium_current: body.new_premium || renovation.premium_current || 0,
          commission_current: body.new_commission || renovation.commission_current || 0,
          coverage_start: new_coverage_start,
          coverage_end: new_coverage_end,
          due_date: new_coverage_end,
          prazo_resolucao: prazo_str,
          etapa: 'planejamento',
          bloqueio: 'sem_bloqueio',
          priority: renovation.priority || 'media',
          status_geral: 'ativo',
          responsible_email: renovation.responsible_email || user.email,
          responsible_name: renovation.responsible_name || displayName(user),
          reseller_id: renovation.reseller_id || '',
          grupo_id: renovation.grupo_id || '',
          salesperson_email: renovation.salesperson_email || '',
          salesperson_name: renovation.salesperson_name || '',
          notes: `Processo de renovação gerado automaticamente pelo fechamento do processo ${renovation.process_number} em ${now().slice(0, 10)}.`,
          next_action: 'Iniciar planejamento da renovação — reserva de mercado empresarial a partir de D-90',
          next_action_date: prazo_str,
          mercado_segurador: [],
          qar_items: [],
          comparativo: {},
          timeline: [],
          last_movement_at: now(),
        });
        const tl = pushEvent(nextRen, {
          event_type: 'processo_gerado_automaticamente',
          description: `Processo gerado automaticamente a partir do fechamento do processo ${renovation.process_number}. Prazo de resolução: ${prazo_str} (D-120).`,
          user_email: user.email, user_name: displayName(user), user_role: user.role || '-',
        });
        await svc.entities.Renovation.update(nextRen.id, { timeline: tl });
        await safeAudit(svc, renovation, user, 'close_renovation', ['etapa', 'status_geral', 'bloqueio'], { etapa: renovation.etapa, status_geral: renovation.status_geral }, { etapa: 'renovado', status_geral: 'renovado', next_process_number: process_number });
        return Response.json({ success: true, next_process_number: process_number, next_renovation_id: nextRen.id, next_prazo: prazo_str });
      }

      default:
        return Response.json({ error: 'Ação desconhecida.' }, { status: 400 });
    }
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});