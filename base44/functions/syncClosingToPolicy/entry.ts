import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Sincroniza a seguradora (e o ramo) do FECHAMENTO (Quote.closed_insurer) para a
// APÓLICE correspondente, garantindo consistência total entre as duas fichas:
//   1) Apólice real (Policy vinculada por quote_id, fallback process_number):
//      atualiza Policy.insurer / Policy.insurance_line quando divergentes.
//   2) Apólice virtual (negocio_efetivado sem emissão formal): a seguradora exibida
//      vem de quoteToPolicyLike, que prioriza closed_insurer, MAS ajustes manuais
//      feitos na aba Apólice (transmission_data.policy_adjustments) sobrepõem.
//      Reconcilia esses ajustes para que o fechamento seja a fonte da verdade.
//
// Gatilho: workflow de entidade no Quote (alteração de closed_insurer/status).
// Auth: workflow (rodando como admin/master) — sem segredo compartilhado.
// dry_run=true: apenas relata o que faria, sem gravar (para teste seguro).

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['master', 'admin'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const quoteId = payload?.args?.quote_id || payload?.quote_id;
    const dryRun = (payload?.args?.dry_run || payload?.dry_run) === true;
    if (!quoteId) return Response.json({ error: 'quote_id obrigatório' }, { status: 400 });

    const svc = base44.asServiceRole;
    const quote = await svc.entities.Quote.get(quoteId);
    if (!quote) return Response.json({ error: 'Cotação não encontrada' }, { status: 404 });

    const closedInsurer = (quote.closed_insurer || quote.insurer || '').trim();
    if (!closedInsurer) {
      return Response.json({ success: true, skipped: 'sem_seguradora_no_fechamento' });
    }
    const insuranceLine = quote.type || '';

    // 1) Apólices reais vinculadas (por quote_id, fallback process_number).
    let policies = await svc.entities.Policy.filter({ quote_id: quote.id });
    if (!policies || policies.length === 0) {
      policies = await svc.entities.Policy.filter({ policy_number: quote.process_number });
    }
    const policyPlans = [];
    let policiesSynced = 0;
    for (const pol of (policies || [])) {
      const patch = {};
      if ((pol.insurer || '') !== closedInsurer) patch.insurer = closedInsurer;
      if (insuranceLine && (pol.insurance_line || '') !== insuranceLine) patch.insurance_line = insuranceLine;
      if (Object.keys(patch).length > 0) {
        policyPlans.push({ policy_id: pol.id, policy_number: pol.policy_number, from: { insurer: pol.insurer, insurance_line: pol.insurance_line }, to: patch });
        if (!dryRun) {
          await svc.entities.Policy.update(pol.id, patch);
        }
        policiesSynced++;
      }
    }

    // 2) Apólice virtual: reconcilia policy_adjustments quando existir ajuste manual
    //    de seguradora/ramo que diverja do fechamento.
    const td = quote.transmission_data || {};
    const pa = td.policy_adjustments || {};
    let virtualReconciled = false;
    const virtualPlan = {};
    if (pa.insurer !== undefined || pa.insurance_line !== undefined) {
      const newPa = { ...pa };
      let changed = false;
      if ((newPa.insurer || '') !== closedInsurer) {
        virtualPlan.insurer = { from: newPa.insurer, to: closedInsurer };
        newPa.insurer = closedInsurer;
        changed = true;
      }
      if (insuranceLine && (newPa.insurance_line || '') !== insuranceLine) {
        virtualPlan.insurance_line = { from: newPa.insurance_line, to: insuranceLine };
        newPa.insurance_line = insuranceLine;
        changed = true;
      }
      if (changed) {
        virtualReconciled = true;
        if (!dryRun) {
          await svc.entities.Quote.update(quote.id, {
            transmission_data: { ...td, policy_adjustments: newPa },
          });
        }
      }
    }

    return Response.json({
      success: true,
      dry_run: dryRun,
      quote_id: quote.id,
      process_number: quote.process_number,
      closed_insurer: closedInsurer,
      insurance_line: insuranceLine,
      real_policies_found: (policies || []).length,
      policies_synced: policiesSynced,
      policy_plans: policyPlans,
      virtual_reconciled: virtualReconciled,
      virtual_plan: virtualPlan,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}