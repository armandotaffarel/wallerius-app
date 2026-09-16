import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { nextProcessNumber } from '../../shared/quoteProcessNumber.ts';

const now = () => new Date().toISOString();
const DAY_MS = 86400000;

function displayName(user) {
  if (!user) return 'Sistema';
  return user.nickname || user.display_name || user.full_name || user.email || 'Sistema';
}

// Status em aberto (não resolvidos). Renovações já efetivadas/perdidas/canceladas
// não geram sucessor — o próximo ciclo nasce do novo processo que o usuário cria
// ao finalizar o atual.
const OPEN_STATUSES = [
  'cadastrando', 'aguardando_atribuicao', 'atribuida_operador',
  'em_cotacao', 'em_negociacao_seguradora', 'pendencia_informacoes',
  'pronta_enviar_vendedor', 'enviada_vendedor', 'proposta_apresentada',
  'em_negociacao', 'revisao_solicitada', 'negociacao_fechada',
  'dados_fechamento_pendente', 'aguardando_transmissao', 'atribuida_transmissao',
  'em_transmissao', 'pendencia_transmissao', 'transmitida',
];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // Automação agendada: roda sem usuário autenticado. Permite execução manual
    // por master (dashboard) para ajustes pontuais.
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    const svc = base44.asServiceRole;
    const today = new Date();

    const all = await svc.entities.Quote.filter({ origem: 'renovacao_carteira' });
    const candidates = all.filter((q) =>
      q.prior_coverage_end &&
      !q.successor_renewal_id &&
      OPEN_STATUSES.includes(q.status)
    );

    // Janela de geração: 30 dias antes do vencimento até 7 dias após (tolera
    // atrasos do cron). Não gera para processos cujo vencimento venceu há mais
    // de 7 dias (esses tornam-se renovação manual).
    const dueList = candidates.filter((q) => {
      const end = new Date(q.prior_coverage_end);
      if (isNaN(end.getTime())) return false;
      const days = Math.ceil((end - today) / DAY_MS);
      return days <= 30 && days >= -7;
    });

    const created = [];
    for (const orig of dueList) {
      // Guarda contra execução concorrente/duplicada (cron sobreposto ou re-execução
      // manual): se já existir um sucessor gerado a partir deste processo, apenas
      // vincula e pula a criação de um novo — evita renovações automáticas duplicadas.
      const already = await svc.entities.Quote.filter({ auto_renewal_source_id: orig.id });
      if (already.length > 0) {
        if (!orig.successor_renewal_id) {
          await svc.entities.Quote.update(orig.id, { successor_renewal_id: already[0].id, successor_renewal_created_at: now() });
        }
        continue;
      }
      // Guarda contra duplicação: se já existe uma renovação MANUAL em aberto
      // (auto_renewal_generated=false) do mesmo cliente + ramo, ela representa o
      // ciclo atual trabalhado pelo usuário — vincula orig a ela como sucessora
      // e NÃO gera uma automática duplicada.
      const normName = (s) => (s || '').trim().toLowerCase();
      const manualMatch = all.find((q) =>
        q.id !== orig.id &&
        !q.auto_renewal_generated &&
        !q.successor_renewal_id &&
        OPEN_STATUSES.includes(q.status) &&
        normName(q.client_name) === normName(orig.client_name) &&
        (q.type || '').trim().toLowerCase() === (orig.type || '').trim().toLowerCase()
      );
      if (manualMatch) {
        await svc.entities.Quote.update(orig.id, { successor_renewal_id: manualMatch.id, successor_renewal_created_at: now() });
        continue;
      }
      const process_number = await nextProcessNumber(svc);
      // Próxima renovação herda cliente, vendedor, revenda, grupo e os dados da
      // apólice anterior (que se torna a "atual"). Vigência fim fica vazia para
      // o usuário montar ao editar a próxima cotação.
      const novo = await svc.entities.Quote.create({
        process_number,
        type: orig.type || 'A definir',
        status: 'cadastrando',
        priority: orig.priority || 'media',
        origem: 'renovacao_carteira',
        salesperson_email: orig.salesperson_email || '',
        salesperson_name: orig.salesperson_name || '',
        reseller_id: orig.reseller_id || '',
        grupo_id: orig.grupo_id || '',
        client_id: orig.client_id || null,
        client_name: orig.client_name || null,
        client_cpf_cnpj: orig.client_cpf_cnpj || null,
        prior_policy_number: orig.prior_policy_number || '',
        prior_insurer: orig.prior_insurer || '',
        prior_coverage_start: orig.prior_coverage_end || '',
        prior_coverage_end: '',
        prior_premium: orig.prior_premium || 0,
        prior_apolice_url: orig.prior_apolice_url || '',
        prior_apolice_name: orig.prior_apolice_name || '',
        auto_renewal_source_id: orig.id,
        auto_renewal_generated: true,
        details: {},
      });
      await svc.entities.Quote.update(orig.id, {
        successor_renewal_id: novo.id,
        successor_renewal_created_at: now(),
      });
      const daysDelta = Math.ceil((new Date(orig.prior_coverage_end) - today) / DAY_MS);
      try {
        await svc.entities.QuoteTimeline.create({
          quote_id: novo.id,
          process_number: novo.process_number,
          user_email: user?.email || 'sistema',
          user_name: user ? displayName(user) : 'Sistema',
          user_role: user?.role || '-',
          event_type: 'renovacao_auto_criada',
          previous_status: null,
          new_status: 'cadastrando',
          description: `Renovação gerada automaticamente (D-${Math.max(0, daysDelta)}) a partir do processo nº ${orig.process_number}.`,
        });
      } catch { /* linha de timestampe opcional: falha não bloqueia a geração */ }
      created.push({
        original_id: orig.id,
        original_process: orig.process_number,
        new_id: novo.id,
        new_process: novo.process_number,
      });
    }

    return Response.json({
      success: true,
      scanned: all.length,
      open_candidates: candidates.length,
      due: dueList.length,
      created: created.length,
      items: created,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});