// Regras da nova tela inicial (Visão geral).
// A produção é montada exatamente como no Dashboard: apólices formais + negócios
// efetivados que ainda não geraram apólice (sem duplicar processo), com as
// movimentações pós-emissão aplicadas e os cancelamentos sem pagamento fora da conta.
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { createProductionFilter } from "@/lib/productionEligibility";
import { indexMovementsByPolicy, applyMovementsToPolicies } from "@/lib/policyMovementEnricher";
import { afterReset } from "@/lib/reportsDataFilters";
import { terminalStages } from "@/lib/crmWorkspace";

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const CANCELED_STATUSES = new Set([
  "canceled",
  "cancelada_por_solicitacao",
  "cancelada_por_inadimplencia",
]);

const pad = (n) => String(n).padStart(2, "0");

export const homeToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

export const shiftMonthKey = (key, delta) => {
  const [year, month] = key.split("-").map(Number);
  const d = new Date(year, month - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

export const monthTitle = (key) => {
  if (!key) return "";
  const [year, month] = key.split("-");
  return `${MONTHS[Number(month) - 1]} de ${year}`;
};

export const monthShort = (key) => {
  if (!key) return "";
  const [year, month] = key.split("-");
  return `${MONTHS[Number(month) - 1].slice(0, 3).toLowerCase()}/${year.slice(2)}`;
};

export const monthOptions = (count = 12, today = homeToday()) => {
  const base = today.slice(0, 7);
  return Array.from({ length: count }, (_, i) => {
    const key = shiftMonthKey(base, -i);
    return { value: key, label: monthTitle(key) };
  });
};

const lastDayOfMonth = (key) => {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month, 0).getDate();
};

const dayOf = (key, day) => `${key}-${pad(day)}`;

const shortRange = (range) => `${range.start.slice(8, 10)} a ${range.end.slice(8, 10)}/${range.end.slice(5, 7)}`;

// Período do mês escolhido. No mês em andamento, compara os mesmos dias do mês
// anterior (ex.: 01 a 05/11 contra 01 a 05/10). Em meses encerrados, compara meses completos.
export function periodForMonth(monthKey, today = homeToday()) {
  const currentMonthKey = today.slice(0, 7);
  const isPartial = monthKey === currentMonthKey;
  const endDay = isPartial ? Number(today.slice(8, 10)) : lastDayOfMonth(monthKey);
  const previousMonthKey = shiftMonthKey(monthKey, -1);
  const previousEndDay = Math.min(endDay, lastDayOfMonth(previousMonthKey));
  const current = { start: dayOf(monthKey, 1), end: dayOf(monthKey, endDay), endDay };
  const previous = { start: dayOf(previousMonthKey, 1), end: dayOf(previousMonthKey, previousEndDay), endDay: previousEndDay };
  return {
    monthKey,
    previousMonthKey,
    isPartial,
    current,
    previous,
    currentLabel: shortRange(current),
    previousLabel: shortRange(previous),
  };
}

export const dateKey = (value) => (typeof value === "string" && value.length >= 10 ? value.slice(0, 10) : null);

export const inRange = (value, range) => {
  const d = dateKey(value);
  return !!d && !!range && d >= range.start && d <= range.end;
};

export const recordsInRange = (records = [], range) => (records || []).filter((r) => inRange(r.start_date, range));

export const sumPremium = (records = []) => records.reduce((sum, r) => sum + Number(r.premium || 0), 0);

export const formatBRL = (value) =>
  `R$ ${Number(value || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatCompactBRL = (value) => {
  const n = Number(value || 0);
  if (Math.abs(n) >= 1000000) return `R$ ${(n / 1000000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (Math.abs(n) >= 1000) return `R$ ${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return formatBRL(n);
};

export const formatDateBR = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

// Lista de registros de produção (apólices reais + negócios efetivados sem apólice).
export function buildProductionRecords({ policies = [], quotes = [], movements = [] } = {}) {
  const formal = (policies || []).filter(afterReset);
  const linkedQuoteIds = new Set(formal.map((p) => p.quote_id).filter(Boolean));
  const linkedNumbers = new Set(formal.map((p) => p.process_number || p.policy_number).filter(Boolean));
  const virtual = (quotes || [])
    .filter((q) => q.status === "negocio_efetivado" && afterReset(q))
    .filter((q) => !linkedQuoteIds.has(q.id) && !linkedNumbers.has(q.process_number));
  const enriched = applyMovementsToPolicies(
    [...formal, ...virtual.map(quoteToPolicyLike)],
    indexMovementsByPolicy(movements)
  );
  const eligible = createProductionFilter(movements, formal);
  return enriched.filter((p) => !CANCELED_STATUSES.has(p.status)).filter(eligible);
}

export function variation(current, previous) {
  const diff = Number(current || 0) - Number(previous || 0);
  const hasBase = Number(previous || 0) > 0;
  return {
    current: Number(current || 0),
    previous: Number(previous || 0),
    diff,
    pct: hasBase ? Math.round((diff / Number(previous)) * 1000) / 10 : null,
    hasBase,
    direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat",
  };
}

// Comparação do período escolhido com o período equivalente anterior,
// incluindo a série diária acumulada usada no gráfico.
export function buildComparison(records = [], period) {
  const currentRecords = recordsInRange(records, period.current);
  const previousRecords = recordsInRange(records, period.previous);
  const cumulative = (list, day) =>
    list
      .filter((r) => Number(dateKey(r.start_date).slice(8, 10)) <= day)
      .reduce((sum, r) => sum + Number(r.premium || 0), 0);

  const series = Array.from({ length: period.current.endDay }, (_, i) => {
    const day = i + 1;
    return {
      label: pad(day),
      atual: cumulative(currentRecords, day),
      anterior: cumulative(previousRecords, Math.min(day, period.previous.endDay)),
    };
  });

  return {
    currentRecords,
    previousRecords,
    series,
    premium: variation(sumPremium(currentRecords), sumPremium(previousRecords)),
    count: variation(currentRecords.length, previousRecords.length),
  };
}

const nameResolver = (users = [], currentUser) => {
  const map = new Map();
  (users || []).forEach((u) => {
    const name = u.nickname || u.display_name || u.full_name || u.email;
    if (u.email && name) map.set(u.email, name);
  });
  if (currentUser?.email) {
    map.set(
      currentUser.email,
      currentUser.nickname || currentUser.display_name || currentUser.full_name || currentUser.email
    );
  }
  return (email, fallback) => map.get(email) || fallback || "Sem vendedor";
};

export const sellerNameResolver = nameResolver;

export function sellerRows(records = [], period, nameOf) {
  const rows = new Map();
  recordsInRange(records, period.current).forEach((r) => {
    const email = r.salesperson_email || "sem-vendedor";
    if (!rows.has(email)) {
      rows.set(email, { email, name: nameOf(email, r.salesperson_name), count: 0, premium: 0 });
    }
    const row = rows.get(email);
    row.count += 1;
    row.premium += Number(r.premium || 0);
  });
  return [...rows.values()].sort((a, b) => b.premium - a.premium || b.count - a.count);
}

const closedStages = new Set(terminalStages);
const todayAsDate = (today) => new Date(`${today}T00:00:00`);

// Contatos que precisam de retorno (não concluídos, com retorno até o fim do período).
export function pendingContacts(opportunities = [], endISO, today = homeToday()) {
  return (opportunities || [])
    .filter((o) => !o.is_draft && !o.agenda_concluded && !closedStages.has(o.stage))
    .map((o) => {
      const due = dateKey(o.next_followup);
      const daysLate = due ? Math.round((todayAsDate(today) - new Date(`${due}T00:00:00`)) / 86400000) : null;
      return { ...o, due, daysLate };
    })
    .filter((o) => o.due && o.due <= endISO)
    .sort((a, b) => a.due.localeCompare(b.due));
}

// Tarefas ainda não concluídas com prazo até o fim do período (sem prazo entra no fim).
export function pendingTasks(tasks = [], endISO, today = homeToday()) {
  return (tasks || [])
    .filter((t) => !t.completed)
    .map((t) => {
      const due = dateKey(t.due_date);
      const daysLate = due ? Math.round((todayAsDate(today) - new Date(`${due}T00:00:00`)) / 86400000) : null;
      return { ...t, due, daysLate };
    })
    .filter((t) => !t.due || t.due <= endISO)
    .sort((a, b) => (a.due || "9999-12-31").localeCompare(b.due || "9999-12-31"));
}