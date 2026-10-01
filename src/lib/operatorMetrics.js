// Métricas de PRODUÇÃO por operador (produtor de cada operação).
// Reaproveita a mesma base do Dashboard/Central de Vendedores (loadSalesCentralBase)
// e o quoteToPolicyLike para calcular o prêmio produzido — não cria segunda fonte.
//
// Um operador é o backoffice que cota/produz as operações (Quote.operator_email).
// O vínculo com o vendedor vem do Quote.salesperson_email.

import { base44 } from "@/api/base44Client";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { safeNum, MONTH_KEY } from "@/lib/salesCentralData";
import { withRetry } from "@/lib/retry";

// Lista operadores cadastrados (backoffice ativos) com nome mensurável.
export async function fetchOperators() {
  try {
    const res = await withRetry(() =>
      base44.functions.invoke("listUsersByRole", { role: "backoffice" })
    ).catch(() => ({}));
    const users = res?.users || res?.data?.users || [];
    return users
      .filter((u) => u.status !== "inativo")
      .map((u) => ({
        id: u.id,
        email: u.email,
        name: u.nickname || u.display_name || u.full_name || u.email,
      }));
  } catch {
    return [];
  }
}

// Conjunto de meses (YYYY-MM) entre start e end (inclusive).
export function monthsBetween(start, end) {
  const out = [];
  if (!start || !end) return out;
  const s = new Date(start);
  const e = new Date(end);
  if (isNaN(s) || isNaN(e)) return out;
  const cur = new Date(s.getFullYear(), s.getMonth(), 1);
  const last = new Date(e.getFullYear(), e.getMonth(), 1);
  while (cur <= last) {
    out.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}`);
    cur.setMonth(cur.getMonth() + 1);
  }
  return out;
}

// Meta ativa do operador (padrão métrica premium).
export function findOperatorGoal(goals, operatorEmail, metric = "premium") {
  return goals.find(
    (g) =>
      g.level === "operator" &&
      g.target_id === operatorEmail &&
      g.status === "active" &&
      g.metric === metric
  );
}

// Métricas por operador, opcionalmente escopadas a um vendedor e a um período.
// Retorna: { email, name, quoted, producedDeals, producedPremium, conversion }
export function computeOperators(base, backofficeUsers, vendedorEmail, periodMonths) {
  const opMap = new Map();

  const ensure = (email, fallbackName) => {
    if (!opMap.has(email)) {
      const bu = backofficeUsers.find((u) => u.email === email);
      opMap.set(email, { email, name: bu?.name || fallbackName || email });
    }
  };

  for (const q of base.quotes) {
    if (!q.operator_email) continue;
    if (vendedorEmail && q.salesperson_email !== vendedorEmail) continue;
    ensure(q.operator_email, q.operator_name);
  }

  // Sem vendedor selecionado: inclui todo backoffice que produziu alguma cotação.
  if (!vendedorEmail) {
    for (const u of backofficeUsers) {
      if (base.quotes.some((q) => q.operator_email === u.email)) ensure(u.email, u.name);
    }
  }

  const ops = Array.from(opMap.values());
  return ops
    .map((op) => {
      const opQuotes = base.quotes.filter(
        (q) =>
          q.operator_email === op.email &&
          (!vendedorEmail || q.salesperson_email === vendedorEmail)
      );
      const inPeriod =
        periodMonths && periodMonths.length
          ? opQuotes.filter((q) => periodMonths.includes(MONTH_KEY(q)))
          : opQuotes;
      const quoted = inPeriod.filter((q) => q.status !== "cancelada").length;
      const produced = inPeriod.filter((q) => q.status === "negocio_efetivado");
      const producedPremium = produced.reduce(
        (s, q) => s + safeNum(quoteToPolicyLike(q).premium),
        0
      );
      const producedDeals = produced.length;
      const conversion = quoted > 0 ? Math.round((producedDeals / quoted) * 100) : 0;
      return { ...op, quoted, producedDeals, producedPremium, conversion };
    })
    .sort((a, b) => b.producedPremium - a.producedPremium);
}

// Produção mensurada de um operador a partir do GRUPO de vendedores
// selecionados (OperatorGroup.members). Espelha computeOperators, mas a
// pertença é por salesperson_email ∈ members (em vez de operator_email).
export function computeOperatorGroupProduction(base, memberEmails, periodMonths) {
  const memberSet = new Set((memberEmails || []).filter(Boolean));
  if (memberSet.size === 0) return { quoted: 0, producedDeals: 0, producedPremium: 0, conversion: 0 };
  const qs = base.quotes.filter((q) => q.salesperson_email && memberSet.has(q.salesperson_email));
  const inPeriod =
    periodMonths && periodMonths.length
      ? qs.filter((q) => periodMonths.includes(MONTH_KEY(q)))
      : qs;
  const quoted = inPeriod.filter((q) => q.status !== "cancelada").length;
  const produced = inPeriod.filter((q) => q.status === "negocio_efetivado");
  const producedPremium = produced.reduce(
    (s, q) => s + safeNum(quoteToPolicyLike(q).premium),
    0
  );
  const producedDeals = produced.length;
  const conversion = quoted > 0 ? Math.round((producedDeals / quoted) * 100) : 0;
  return { quoted, producedDeals, producedPremium, conversion };
}

// Formata o valor realizado conforme a métrica da meta.
export function formatAchieved(metric, vals) {
  switch (metric) {
    case "premium":
      return { value: vals.premium, display: fmtBRLSafe(vals.premium) };
    case "policies":
      return { value: vals.producedDeals, display: String(vals.producedDeals) };
    case "quotes":
      return { value: vals.quoted, display: String(vals.quoted) };
    case "conversion":
      return { value: vals.conversion, display: `${vals.conversion}%` };
    default:
      return { value: 0, display: "—" };
  }
}

// Formata o valor da meta conforme a métrica.
export function formatGoalValue(metric, value) {
  const v = Number(value || 0);
  if (metric === "premium") return fmtBRLSafe(v);
  if (metric === "conversion") return `${v}%`;
  return String(v);
}

const fmtBRLSafe = (v) =>
  `R$ ${Number(v || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;