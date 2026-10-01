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
  const commissionRateSum = mine.reduce((s, p) => s + safeNum(p.commission_rate), 0);
  return { premium, policies: mine.length, commission, commissionRateSum };
}

// Produção de um vendedor no período (reaproveita computeVendedorMetrics).
function vendedorProduction(base, vendedor, periodMonths, claimedPrepostoIds) {
  const m = computeVendedorMetrics(base, vendedor, periodMonths, claimedPrepostoIds);
  return { premium: m.premium, policies: m.closedDeals, commission: m.commission, commissionRateSum: m.commissionRateSum };
}

// Calcula o "achieved" de uma meta conforme a métrica, somando a produção do alvo/grupo.
export function computeGoalAchieved(base, goal, vendedores, claimedPrepostoIds) {
  const months = monthsFor(goal);
  let premium = 0;
  let policies = 0;
  let commission = 0;
  let commissionRateSum = 0;

  if (goal.level === "salesperson") {
    const v = vendedores.find((x) => x.email === goal.target_id);
    if (v) {
      const p = vendedorProduction(base, v, months, claimedPrepostoIds);
      premium = p.premium;
      policies = p.policies;
      commission = p.commission;
      commissionRateSum = p.commissionRateSum;
    }
  } else if (goal.level === "reseller") {
    const p = resellerProduction(base, goal.target_id, months);
    premium = p.premium;
    policies = p.policies;
    commission = p.commission;
    commissionRateSum = p.commissionRateSum;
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
          commissionRateSum += p.commissionRateSum;
        }
      } else if (m.type === "revenda") {
        const p = resellerProduction(base, m.id, months);
        premium += p.premium;
        policies += p.policies;
        commission += p.commission;
        commissionRateSum += p.commissionRateSum;
      }
    }
  }

  // Devolve TODAS as métricas calculadas — cada métrica selecionada na meta
  // (multi-seleção) pega o seu realizado correspondente.
  // avg_commission = média do PERCENTUAL de comissão por processo (ex.: 8×20% + 2×10%
  // → 180/10 = 18%). Não é o valor em R$ gerado pela comissão.
  return {
    premium,
    policies,
    commission,
    avg_commission: policies > 0 ? commissionRateSum / policies : 0,
    quotes: 0, // métrica de cotações não aplicada neste cálculo
    conversion: 0, // conversão requer base de cotações abertas (manter 0)
  };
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