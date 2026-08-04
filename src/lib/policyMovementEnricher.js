// Aplica movimentações pós-emissão (endossos, cancelamentos, estornos,
// reativações) numa lista de apólices, retornando a mesma forma de objeto com
// os valores "vigentes" — prêmio e comissão já líquidos das variações
// algébricas. Usado pelo Dashboard e pela página de Comissões para que os KPIs
// reflitam automaticamente ajustes registrados no fluxo de movimentações.
//
// Princípio: nunca apaga os originais — guardados em `_orig_*` — para auditoria.
// Apólices virtuais (originadas de Quotes, sem `policy_id` real em
// PolicyMovement) permanecem inalteradas, pois não possuem movimentação.

import {
  vigenteNetPremium,
  predictedUpdatedCommission,
  computeApolicyStatus,
  round,
} from "@/lib/postEmission";

// Indexa movimentações ativas (não canceladas logicamente) por policy_id.
export const indexMovementsByPolicy = (movements = []) => {
  const byPolicy = new Map();
  for (const m of movements) {
    if (!m || !m.policy_id || m.is_canceled) continue;
    const list = byPolicy.get(m.policy_id) || [];
    list.push(m);
    byPolicy.set(m.policy_id, list);
  }
  return byPolicy;
};

// Enriquece cada apólice com prêmio, comissão e status "vigentes". A função
// preserva os campos originais em `_orig_*` e sobrescreve os campos públicos
// (`net_premium`, `premium`, `commission_value`, `status`) com os valores já
// contabilizando as movimentações. Se uma apólice não tem movimentação, ela é
// devolvida inalterada (sem overhead). `premium_delta_total` sempre é exposto.
export const applyMovementsToPolicies = (policies = [], movementsByPolicy = new Map()) =>
  (policies || []).map((p) => {
    const mv = movementsByPolicy.get(p.id) || [];
    if (!mv.length) return p;

    const vigenteNet = vigenteNetPremium(p, mv);
    const previsto = predictedUpdatedCommission(p, mv);
    const statusVigente = computeApolicyStatus(p, mv);
    // Prêmio total vigente = prêmio total original + soma algébrica dos premium_delta.
    const sumPremiumDelta = round(
      mv.reduce((s, m) => s + Number(m.premium_delta || 0), 0)
    );
    const vigentePremium = round((Number(p._orig_premium ?? p.premium) || 0) + sumPremiumDelta);

    return {
      ...p,
      _orig_net_premium: p._orig_net_premium ?? p.net_premium,
      _orig_premium: p._orig_premium ?? p.premium,
      _orig_commission_value: p._orig_commission_value ?? p.commission_value,
      _orig_status: p._orig_status ?? p.status,
      net_premium: vigenteNet,
      premium: vigentePremium,
      commission_value: previsto,
      status: statusVigente,
      _has_movements: true,
      _movement_count: mv.length,
    };
  });

const CANCEL_STATUSES = new Set([
  "cancelada_por_solicitacao",
  "cancelada_por_inadimplencia",
  "encerrada",
]);

// Conveniência: indica se a apólice (já enriquecida) está cancelada/encerrada
// segundo as movimentações registradas.
export const isPolicyCanceled = (policy) =>
  !!(policy && policy._has_movements && CANCEL_STATUSES.has(policy.status));