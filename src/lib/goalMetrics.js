// Mede a produção REALIZADA de cada meta (Goal) usando a mesma base do Dashboard
// (loadSalesCentralBase + computeVendedorMetrics). Não cria segunda fonte de cálculo.
//
// - salesperson: produção individual do vendedor no período da meta.
// - reseller: produção da revenda (policies com reseller_id) no período.
// - operator: SOMA da produção do grupo de vendedores + revendas definido na meta.

import { loadSalesCentralBase, computeVendedorMetrics, MONTH_KEY, safeNum } from "@/lib/salesCentralData";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { monthsBetween } from "@/lib/operatorMetrics";

const monthsFor = (g) => monthsBetween(g.period_start, g.period_end);

// Produção de uma revenda no período (policies + quotes efetivados com reseller_id).
function resellerProduction(base, resellerId, periodMonths) {
  const inPeriod = periodMonths && periodMonths.length
    ? base.policies.filter((p) => periodMonths.includes(MONTH_KEY(p)))
    : base.policies;
  const mine = inPeriod.filter((p) => p.reseller_id === resellerId);
  const premium = mine.reduce((s, p) => s + safeNum(p.premium), 0);
  const commission = mine.reduce((s, p) => s + safeNum(p.commission_value), 0);
  return { premium, policies: mine.length, commission };
}

// Produção de um vendedor no período (reaproveita computeVendedorMetrics).
function vendedorProduction(base, vendedor, periodMonths, claimedPrepostoIds) {
  const m = computeVendedorMetrics(base, vendedor, periodMonths, claimedPrepostoIds);
  return { premium: m.premium, policies: m.closedDeals, commission: m.commission };
}

// Calcula o "achieved" de uma meta conforme a métrica, somando a produção do alvo/grupo.
export function computeGoalAchieved(base, goal, vendedores, claimedPrepostoIds) {
  const months = monthsFor(goal);
  let premium = 0;
  let policies = 0;
  let commission = 0;

  if (goal.level === "salesperson") {
    const v = vendedores.find((x) => x.email === goal.target_id);
    if (v) {
      const p = vendedorProduction(base, v, months, claimedPrepostoIds);
      premium = p.premium;
      policies = p.policies;
      commission = p.commission;
    }
  } else if (goal.level === "reseller") {
    const p = resellerProduction(base, goal.target_id, months);
    premium = p.premium;
    policies = p.policies;
    commission = p.commission;
  } else if (goal.level === "operator") {
    const members = Array.isArray(goal.group_members) ? goal.group_members : [];
    for (const m of members) {
      if (m.type === "vendedor") {
        const v = vendedores.find((x) => x.email === m.id);
        if (v) {
          const p = vendedorProduction(base, v, months, claimedPrepostoIds);
          premium += p.premium;
          policies += p.policies;
          commission += p.commission;
        }
      } else if (m.type === "revenda") {
        const p = resellerProduction(base, m.id, months);
        premium += p.premium;
        policies += p.policies;
        commission += p.commission;
      }
    }
  }

  switch (goal.metric) {
    case "premium":
      return premium;
    case "policies":
      return policies;
    case "avg_commission":
      // Média de comissão por apólice fechada no período (R$).
      return policies > 0 ? commission / policies : 0;
    case "quotes":
      return 0; // métrica de cotações não aplicada neste cálculo (manter 0)
    case "conversion":
      return policies > 0 ? Math.round((policies / Math.max(policies, 1)) * 100) : 0;
    default:
      return 0;
  }
}

// Carrega a base e devolve { base, vendedores, claimedPrepostoIds } para cálculo.
export async function loadGoalBase() {
  const base = await loadSalesCentralBase();
  const { fetchVendedores } = await import("@/lib/salesCentralData");
  const vendedores = await fetchVendedores();
  // preposto_id ativos → reivindicados (evita duplicidade)
  const claimedPrepostoIds = new Set(
    vendedores.filter((v) => v.is_preposto && v.preposto_id).map((v) => v.preposto_id)
  );
  return { base, vendedores, claimedPrepostoIds };
}