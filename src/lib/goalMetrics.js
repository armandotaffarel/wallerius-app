// Mede a produção REALIZADA de cada meta (Goal) considerando:
//   • DATA DO FECHAMENTO (effectuated_at) como base do período — não a vigência.
//   • Somente SEGUROS NOVOS (origem = novo_negocio). Renovações de carteira
//     (renovacao_carteira) e endossos (is_endosso) são excluídos da meta.
//
// A base é a mesma do Dashboard (loadSalesCentralBase), mas o cálculo aqui é
// independente: opera sobre base.quotes (negocio_efetivado) para ter acesso ao
// effectuated_at e à origem — campos que não existem nas apólices importadas.
// Isso diverge do Dashboard (que usa vigência via quoteToPolicyLike) por design:
// a meta mede fechamento de seguros novos, o dashboard mede vigência geral.

import { loadSalesCentralBase, safeNum } from "@/lib/salesCentralData";
// Meses (YYYY-MM) do período da meta, lidos direto do texto da data para não
// sofrer deslocamento de fuso (01/10 virando 30/09). Exclusivo das metas.
const monthsFor = (g) => {
  const out = [];
  if (!g.period_start || !g.period_end) return out;
  let [y, m] = String(g.period_start).slice(0, 7).split("-").map(Number);
  const [ey, em] = String(g.period_end).slice(0, 7).split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
};

// Mês (YYYY-MM) da DATA DO FECHAMENTO.
// Fallback closing_coverage_start -> updated_date para registros legados sem
// effectuated_at (mantém alinhado com a tela de Fechamentos).
const FECHAMENTO_MONTH = (q) => {
  const d = q.effectuated_at || q.closing_coverage_start || q.updated_date;
  if (!d) return null;
  // Data/hora (ISO em UTC) → mês no horário local; data simples → lida como texto.
  if (String(d).includes("T")) {
    const dt = new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
  }
  return String(d).slice(0, 7);
};

// É seguro novo? origem padrão (novo_negocio) ou ausente, e não é endosso.
const isNovoNegocio = (q) => !q.is_endosso && (!q.origem || q.origem === "novo_negocio");

// Quotes efetivados (seguros novos) atribuídos ao vendedor, no período da meta.
export function vendedorFechamentos(base, vendedor, periodMonths, claimedPrepostoIds) {
  const email = vendedor.email;
  const prepostoId = vendedor.preposto_id;
  const claimedIds = claimedPrepostoIds || new Set();
  const belongsToActivePreposto = (q) =>
    q.preposto_id && claimedIds.has(q.preposto_id) && q.preposto_id !== prepostoId;

  const mine = base.quotes.filter((q) => {
    if (q.status !== "negocio_efetivado") return false;
    if (!isNovoNegocio(q)) return false;
    if (prepostoId && q.preposto_id === prepostoId) return true;
    if (belongsToActivePreposto(q)) return false;
    return (
      q.salesperson_email === email ||
      q.preposto_email === email ||
      q.preposto1_vendedor_email === email ||
      q.preposto2_vendedor_email === email
    );
  });

  const inPeriod = periodMonths && periodMonths.length
    ? mine.filter((q) => periodMonths.includes(FECHAMENTO_MONTH(q)))
    : mine;

  const premium = inPeriod.reduce((s, q) => s + safeNum(q.total_premium || q.net_premium || 0), 0);
  const commission = inPeriod.reduce((s, q) => s + safeNum(q.worked_commission), 0);
  const commissionRateSum = inPeriod.reduce((s, q) => s + safeNum(q.commission_rate_worked), 0);
  return { premium, policies: inPeriod.length, commission, commissionRateSum };
}

// Quotes efetivados (seguros novos) de uma revenda, no período da meta.
function revendaFechamentos(base, resellerId, periodMonths) {
  const mine = base.quotes.filter(
    (q) => q.status === "negocio_efetivado" && isNovoNegocio(q) && q.reseller_id === resellerId
  );
  const inPeriod = periodMonths && periodMonths.length
    ? mine.filter((q) => periodMonths.includes(FECHAMENTO_MONTH(q)))
    : mine;
  const premium = inPeriod.reduce((s, q) => s + safeNum(q.total_premium || q.net_premium || 0), 0);
  const commission = inPeriod.reduce((s, q) => s + safeNum(q.worked_commission), 0);
  const commissionRateSum = inPeriod.reduce((s, q) => s + safeNum(q.commission_rate_worked), 0);
  return { premium, policies: inPeriod.length, commission, commissionRateSum };
}

// Calcula o "achieved" de uma meta conforme a métrica, somando os fechamentos
// de seguros novos do alvo/grupo no período (base: data do fechamento).
export function computeGoalAchieved(base, goal, vendedores, claimedPrepostoIds) {
  const months = monthsFor(goal);
  let premium = 0;
  let policies = 0;
  let commission = 0;
  let commissionRateSum = 0;

  if (goal.level === "salesperson") {
    const v = vendedores.find((x) => x.email === goal.target_id);
    if (v) {
      const p = vendedorFechamentos(base, v, months, claimedPrepostoIds);
      premium = p.premium;
      policies = p.policies;
      commission = p.commission;
      commissionRateSum = p.commissionRateSum;
    }
  } else if (goal.level === "reseller") {
    const p = revendaFechamentos(base, goal.target_id, months);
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
          const p = vendedorFechamentos(base, v, months, claimedPrepostoIds);
          premium += p.premium;
          policies += p.policies;
          commission += p.commission;
          commissionRateSum += p.commissionRateSum;
        }
      } else if (m.type === "revenda") {
        const p = revendaFechamentos(base, m.id, months);
        premium += p.premium;
        policies += p.policies;
        commission += p.commission;
        commissionRateSum += p.commissionRateSum;
      }
    }
  }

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