import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// IA Validadora do Sistema: percorre os setores (Cotações, Fechamentos,
// Comissões, Apólices, Movimentações, Auditoria), cruza os dados para validar
// que estão se conversando, "aprende" os fluxos via LLM e grava cada execução
// num feed de auditoria rastreável (SystemValidationReport).
//
// Pode ser invocada:
//  - manualmente por Master/Admin/Backoffice (ex.: botão na tela)
//  - pela automação a cada 2h, via `args.secret` (sem usuário logado)

const AUTOMATION_SECRET = "qa_system_validator_4f8a1c7e3b9d2f6a5c0e8b1d4f7a9c3e";

function displayName(user) {
  if (!user) return 'Sistema (automático)';
  return user.nickname || user.display_name || user.full_name || user.email || 'Sistema';
}

const num = (v) => Number(v || 0);
const ERR = {
  NO_VENDEDOR: 'Sem vendedor',
  NO_REVENDA: 'Sem revenda',
  NO_VIGENCIA: 'Sem vigência',
  NO_COMMISSION: 'Sem comissão',
  COMM_MISMATCH: 'Comissão divergente',
  POLICY_OOS: 'Apólice dessincronizada',
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));
    const isAutomated = payload?.args?.secret && payload.args.secret === AUTOMATION_SECRET;

    let user;
    if (!isAutomated) {
      user = await base44.auth.me();
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      if (!['master', 'admin', 'backoffice'].includes(user.role)) {
        return Response.json({ error: 'Apenas Masters e operadores (backoffice) podem executar a validação.' }, { status: 403 });
      }
    } else {
      user = { email: 'sistema@automacao', nickname: 'Sistema (automático)' };
    }

    const svc = base44.asServiceRole;

    // === Carrega todos os setores ===
    const [quotes, policies, commissions, movements, auditLogs] = await Promise.all([
      svc.entities.Quote.list('-created_date', 2000),
      svc.entities.Policy.list('-created_date', 1000),
      svc.entities.Commission.list('-created_date', 1000),
      svc.entities.PolicyMovement.list('-created_date', 1000).catch(() => []),
      svc.entities.AuditLog.list('-created_date', 500),
    ]);

    const closed = quotes.filter((q) => q.status === 'negocio_efetivado');
    const monthKey = (iso) => (iso ? String(iso).slice(0, 7) : null);
    const vigenciaOf = (q) => q.closing_coverage_start || q.effectuated_at || q.updated_date;

    // === Lista acionável de processos com erro (determinística) ===
    const commByProcess = {};
    for (const c of commissions) if (c.policy_number) commByProcess[c.policy_number] = c;
    const policyByQuote = {};
    for (const p of policies) {
      if (p.quote_id) policyByQuote[p.quote_id] = p;
      if (p.process_number && !policyByQuote[`pn:${p.process_number}`]) policyByQuote[`pn:${p.process_number}`] = p;
    }

    const errorItems = [];
    const pushErr = (q, error_type) => errorItems.push({
      process_number: q.process_number || '',
      quote_id: q.id || '',
      client_name: q.client_name || '',
      error_type,
      link: q.id ? `/quote-process?id=${q.id}` : '',
    });

    for (const q of closed) {
      if (!q.salesperson_email) pushErr(q, ERR.NO_VENDEDOR);
      if (!q.reseller_id) pushErr(q, ERR.NO_REVENDA);
      if (!q.closing_coverage_start) pushErr(q, ERR.NO_VIGENCIA);
      const c = commByProcess[q.process_number];
      if (!c) pushErr(q, ERR.NO_COMMISSION);
      else {
        const premiumOk = Math.abs(num(c.premium) - num(q.net_premium)) < 1;
        const commOk = Math.abs(num(c.commission_value) - num(q.worked_commission)) < 1;
        const sellerOk = (c.salesperson_email || '') === (q.salesperson_email || '');
        if (!(premiumOk && commOk && sellerOk)) pushErr(q, ERR.COMM_MISMATCH);
      }
      const p = policyByQuote[q.id] || policyByQuote[`pn:${q.process_number}`];
      if (p) {
        if (Math.abs(num(p.premium) - num(q.total_premium)) > 1
          || (p.salesperson_email || '') !== (q.salesperson_email || '')
          || (p.reseller_id || '') !== (q.reseller_id || '')) {
          pushErr(q, ERR.POLICY_OOS);
        }
      }
    }

    // === Reconciliação mensal (vigência) — base do Dashboard e do e-mail ===
    const byMonth = {};
    for (const q of closed) {
      const k = monthKey(vigenciaOf(q));
      if (!k) continue;
      byMonth[k] = (byMonth[k] || 0) + num(q.total_premium);
    }
    const monthlyPreview = Object.entries(byMonth).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 3)
      .map(([k, v]) => ({ mes: k, premio: v, fechados: closed.filter((q) => monthKey(vigenciaOf(q)) === k).length }));

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recentAudit = auditLogs.filter((a) => new Date(a.created_date).getTime() >= sevenDaysAgo).length;

    // Contagem por tipo de erro (para o resumo)
    const errorByType = {};
    for (const it of errorItems) errorByType[it.error_type] = (errorByType[it.error_type] || 0) + 1;

    const facts = {
      resumo: {
        total_cotacoes: quotes.length,
        total_fechamentos: closed.length,
        total_apolices: policies.length,
        total_comissoes: commissions.length,
        total_movimentacoes: movements.length,
      },
      erros_por_tipo: errorByType,
      total_processos_com_erro: new Set(errorItems.map((e) => e.process_number)).size,
      linkage_holes: {
        sem_vendedor: errorItems.filter((e) => e.error_type === ERR.NO_VENDEDOR).map((e) => e.process_number).slice(0, 20),
        sem_revenda: errorItems.filter((e) => e.error_type === ERR.NO_REVENDA).map((e) => e.process_number).slice(0, 20),
        sem_vigencia: errorItems.filter((e) => e.error_type === ERR.NO_VIGENCIA).map((e) => e.process_number).slice(0, 20),
        sem_comissao: errorItems.filter((e) => e.error_type === ERR.NO_COMMISSION).map((e) => e.process_number).slice(0, 20),
        comissao_divergente: errorItems.filter((e) => e.error_type === ERR.COMM_MISMATCH).map((e) => e.process_number).slice(0, 20),
        apolice_dessincronizada: errorItems.filter((e) => e.error_type === ERR.POLICY_OOS).map((e) => e.process_number).slice(0, 20),
      },
      reconciliacao_mensal_vigencia: monthlyPreview,
      auditoria: { entradas_ultimos_7d: recentAudit, total_historico: auditLogs.length },
    };

    // === IA: aprende os fluxos e valida consistência (manual). Na automação, usa só o estrutural. ===
    const prompt = `Você é a IA Validadora do Wallerius App — corretora de seguros rural.
Leia os FATOS coletados e VALIDE que os setores estão "se conversando".

FLUXO ESPERADO (aprenda este encadeamento):
1. Cotação criada com vendedor + revenda.
2. Vira "negocio_efetivado" com vendedor (salesperson_email), revenda (reseller_id) e VIGÊNCIA (closing_coverage_start) — barreira de fechamento.
3. Cada fechamento gera Comissão (policy_number = process_number, premium = net_premium, commission_value = worked_commission, mesmo salesperson_email).
4. Se passou pela transmissão, gera Apólice (Policy) com quote_id, premium = total_premium, mesmo vendedor/revenda.
5. Dashboard e relatório mensal por e-mail medem "produzido no mês" pela VIGÊNCIA (closing_coverage_start).

VALIDE cada setor. Retorne SOMENTE JSON conforme o schema. "aprendizado" = o que você compreendeu do fluxo. "setores_alinhados" = setores OK. "divergences" = cada problema (severidade, setor, resumo, processos, correção sugerida). "veredito_geral" = frase síntese.`;

    const responseSchema = {
      type: 'object',
      properties: {
        setores_alinhados: { type: 'array', items: { type: 'string' } },
        divergences: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              setor: { type: 'string' },
              severidade: { type: 'string', enum: ['alta', 'media', 'baixa'] },
              resumo: { type: 'string' },
              processos: { type: 'array', items: { type: 'string' } },
              correcao_sugerida: { type: 'string' },
            },
          },
        },
        aprendizado: { type: 'array', items: { type: 'string' } },
        recomendacoes: { type: 'array', items: { type: 'string' } },
        veredito_geral: { type: 'string' },
      },
    };

    let verdict;
    if (isAutomated) {
      // Automação: veredito estrutural (sem custo de LLM a cada 2h).
      const d = [];
      if (errorByType[ERR.NO_VENDEDOR]) d.push({ setor: 'Fechamentos', severidade: 'alta', resumo: `${errorByType[ERR.NO_VENDEDOR]} sem vendedor`, processos: facts.linkage_holes.sem_vendedor, correcao_sugerida: 'Reatribuir vendedor no processo.' });
      if (errorByType[ERR.NO_REVENDA]) d.push({ setor: 'Fechamentos', severidade: 'alta', resumo: `${errorByType[ERR.NO_REVENDA]} sem revenda`, processos: facts.linkage_holes.sem_revenda, correcao_sugerida: 'Definir revenda no fechamento.' });
      if (errorByType[ERR.NO_VIGENCIA]) d.push({ setor: 'Fechamentos/Relatórios', severidade: 'alta', resumo: `${errorByType[ERR.NO_VIGENCIA]} sem vigência`, processos: facts.linkage_holes.sem_vigencia, correcao_sugerida: 'Preencher closing_coverage_start.' });
      if (errorByType[ERR.NO_COMMISSION]) d.push({ setor: 'Comissões', severidade: 'media', resumo: `${errorByType[ERR.NO_COMMISSION]} sem comissão`, processos: facts.linkage_holes.sem_comissao, correcao_sugerida: 'Gerar comissão vinculada ao processo.' });
      if (errorByType[ERR.COMM_MISMATCH]) d.push({ setor: 'Comissões', severidade: 'media', resumo: `${errorByType[ERR.COMM_MISMATCH]} comissão divergente`, processos: facts.linkage_holes.comissao_divergente, correcao_sugerida: 'Recalcular comissão pelo fechamento.' });
      if (errorByType[ERR.POLICY_OOS]) d.push({ setor: 'Apólices', severidade: 'media', resumo: `${errorByType[ERR.POLICY_OOS]} apólice dessincronizada`, processos: facts.linkage_holes.apolice_dessincronizada, correcao_sugerida: 'Regravar valores do fechamento na apólice.' });
      verdict = {
        setores_alinhados: d.length ? ['CRM', 'Cotações', 'Movimentações'] : ['Todos os setores alinhados'],
        divergences: d,
        aprendizado: ['Automação de validação estrutural a cada 2h — sem LLM para reduzir custo.'],
        recomendacoes: d.length ? ['Operador: abrir os processos listados e completar a barreira de fechamento.'] : ['Nenhuma ação necessária.'],
        veredito_geral: d.length ? `${facts.total_processos_com_erro} processo(s) com erro encontrado(s)` : 'Sistema alinhado',
      };
    } else {
      try {
        const llm = await svc.integrations.Core.InvokeLLM({
          prompt: `${prompt}\n\nFATOS COLETADOS:\n${JSON.stringify(facts, null, 2)}`,
          response_json_schema: responseSchema,
        });
        verdict = typeof llm === 'string' ? JSON.parse(llm) : llm;
      } catch (e) {
        const d = [];
        if (errorByType[ERR.NO_VENDEDOR]) d.push({ setor: 'Fechamentos', severidade: 'alta', resumo: `${errorByType[ERR.NO_VENDEDOR]} sem vendedor`, processos: facts.linkage_holes.sem_vendedor, correcao_sugerida: 'Reatribuir vendedor.' });
        if (errorByType[ERR.NO_REVENDA]) d.push({ setor: 'Fechamentos', severidade: 'alta', resumo: `${errorByType[ERR.NO_REVENDA]} sem revenda`, processos: facts.linkage_holes.sem_revenda, correcao_sugerida: 'Definir revenda.' });
        if (errorByType[ERR.NO_VIGENCIA]) d.push({ setor: 'Fechamentos/Relatórios', severidade: 'alta', resumo: `${errorByType[ERR.NO_VIGENCIA]} sem vigência`, processos: facts.linkage_holes.sem_vigencia, correcao_sugerida: 'Preencher vigência.' });
        if (errorByType[ERR.COMM_MISMATCH]) d.push({ setor: 'Comissões', severidade: 'media', resumo: `${errorByType[ERR.COMM_MISMATCH]} comissão divergente`, processos: facts.linkage_holes.comissao_divergente, correcao_sugerida: 'Recalcular comissão.' });
        verdict = {
          setores_alinhados: ['CRM', 'Cotações'],
          divergences: d,
          aprendizado: ['IA indisponível — validação estrutural aplicada como fallback.'],
          recomendacoes: d.length ? ['Corrigir os processos listados.'] : ['Sistema alinhado.'],
          veredito_geral: d.length ? `${d.length} divergência(s) estrutural(is)` : 'Sistema alinhado (fallback)',
        };
      }
    }

    const divergences = Array.isArray(verdict.divergences) ? verdict.divergences : [];
    const now = new Date().toISOString();
    const report = await svc.entities.SystemValidationReport.create({
      run_at: now,
      run_by_email: user.email,
      run_by_name: displayName(user),
      is_automated: isAutomated,
      veredito_geral: verdict.veredito_geral || '—',
      divergences_count: divergences.length,
      error_items: errorItems,
      sectors_aligned: verdict.setores_alinhados || [],
      divergences,
      learnings: verdict.aprendizado || [],
      recommendations: verdict.recomendacoes || [],
      facts,
    });

    return Response.json({ success: true, report });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});