// Resolve qual meta (Goal) vale para o período escolhido na tela e ajusta o
// alvo quando a meta cadastrada cobre uma janela diferente da selecionada.
//
// Exemplos:
//   • Meta trimestral de R$ 450.000 e filtro "Mês corrente" → alvo do mês = 1/3 (R$ 150.000).
//   • Meta trimestral e filtro "Trimestre" → alvo cheio (R$ 450.000).
//   • Metas mensais e filtro "Trimestre" → soma das metas mensais que cobrem o trimestre.
//   • Filtro "Semestre" com meta trimestral → 2× a meta trimestral.

export const GOAL_TYPE_BY_MONTHS = { 1: "monthly", 3: "quarterly", 12: "annual" };

const monthKeyOf = (value) => {
  if (!value) return null;
  return String(value).slice(0, 7);
};

export function monthsOfPeriod(periodKey) {
  if (!periodKey) return [];
  return Array.isArray(periodKey) ? periodKey : [periodKey];
}

// Meses (YYYY-MM) cobertos pela meta.
export function goalMonths(goal) {
  const start = monthKeyOf(goal?.period_start);
  const end = monthKeyOf(goal?.period_end);
  if (!start || !end) return [];
  const out = [];
  let [y, m] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

// Valor-alvo da métrica de prêmio (metas multi-métrica guardam o alvo em metrics[]).
export function goalPremiumValue(goal) {
  const list = Array.isArray(goal?.metrics) ? goal.metrics : [];
  const premium = list.find((m) => m?.metric === "premium");
  if (premium && Number.isFinite(Number(premium.value))) return Number(premium.value);
  return Number(goal?.value) || 0;
}

// Meta do vendedor aplicável ao período + alvo já ajustado à janela escolhida.
export function selectGoalForPeriod(goals, email, periodKey) {
  const months = monthsOfPeriod(periodKey);
  if (!months.length || !email) return null;

  const candidates = (Array.isArray(goals) ? goals : []).filter(
    (g) => g.level === "salesperson" && g.target_id === email && g.status === "active"
  );
  if (!candidates.length) return null;

  const overlap = (g) => {
    const gm = goalMonths(g);
    return months.filter((m) => gm.includes(m)).length;
  };

  const applicable = candidates.filter((g) => overlap(g) > 0);
  if (!applicable.length) return null;

  const span = months.length;
  const exactType = GOAL_TYPE_BY_MONTHS[span];
  const exact = exactType ? applicable.filter((g) => g.type === exactType) : [];

  if (exact.length) {
    const value = exact.reduce((s, g) => s + goalPremiumValue(g), 0);
    return { goal: exact[0], months, value, factor: 1 };
  }

  // Nenhuma meta do tipo do período: usa a de maior sobreposição e proporcionaliza.
  const chosen = [...applicable].sort(
    (a, b) => overlap(b) - overlap(a) || goalMonths(b).length - goalMonths(a).length
  )[0];
  const chosenSpan = goalMonths(chosen).length || span;
  const factor = span / chosenSpan;
  return { goal: chosen, months, value: goalPremiumValue(chosen) * factor, factor };
}

// Mês (YYYY-MM) do fechamento do negócio.
export function fechamentoMonth(quote) {
  const d = quote?.effectuated_at || quote?.closing_coverage_start || quote?.updated_date;
  if (!d) return null;
  const s = String(d);
  if (s.includes("T")) {
    const dt = new Date(s);
    if (Number.isNaN(dt.getTime())) return s.slice(0, 7);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
  }
  return s.slice(0, 7);
}

export function isNovoNegocio(quote) {
  return !quote?.is_endosso && (!quote?.origem || quote.origem === "novo_negocio");
}

// Dias úteis do período escolhido: total, decorridos até hoje e restantes.
export function periodPace(periodKey, reference = new Date()) {
  const months = monthsOfPeriod(periodKey);
  if (!months.length) return { total: 0, elapsed: 0, remaining: 0 };

  const [sy, sm] = months[0].split("-").map(Number);
  const [ey, em] = months[months.length - 1].split("-").map(Number);
  const start = new Date(sy, sm - 1, 1);
  const end = new Date(ey, em, 0);
  const ref = new Date(reference);
  ref.setHours(0, 0, 0, 0);

  const cursor = new Date(start);
  let total = 0;
  let elapsed = 0;
  while (cursor <= end) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      total += 1;
      if (cursor <= ref) elapsed += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return { total, elapsed, remaining: Math.max(total - elapsed, 0) };
}