import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";

const MONTH_LABELS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const pad = (n) => String(n).padStart(2, "0");

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const currentMonthKey = () => todayISO().slice(0, 7);

export const monthKeyOf = (dateStr) =>
  typeof dateStr === "string" && dateStr.length >= 7 ? dateStr.slice(0, 7) : null;

export const monthLabel = (key) => {
  if (!key) return "";
  const [year, month] = key.split("-");
  return `${MONTH_LABELS[Number(month) - 1]}/${year.slice(2)}`;
};

const shiftMonth = (key, delta) => {
  const [year, month] = key.split("-").map(Number);
  const d = new Date(year, month - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

const toDate = (iso) => new Date(`${iso}T00:00:00`);
export const daysDiff = (iso, reference = todayISO()) =>
  Math.round((toDate(reference) - toDate(iso)) / 86400000);

export const formatDateBR = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "-");

export const formatBRL = (value) =>
  `R$ ${Number(value || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Produção da revenda = apólices formais + negócios efetivados que ainda não geraram
// apólice (mesma regra do Dashboard), sem contar o mesmo processo duas vezes.
export function buildResellerProduction(policies = [], effectuatedQuotes = []) {
  const linkedQuoteIds = new Set(policies.map((p) => p.quote_id).filter(Boolean));
  const linkedNumbers = new Set(policies.map((p) => p.process_number || p.policy_number).filter(Boolean));
  const pending = effectuatedQuotes
    .filter((q) => !linkedQuoteIds.has(q.id) && !linkedNumbers.has(q.process_number))
    .map(quoteToPolicyLike);
  return [...policies, ...pending];
}

export function monthlySeries(records = [], months = 6, referenceKey = currentMonthKey()) {
  return Array.from({ length: months }, (_, i) => shiftMonth(referenceKey, i - (months - 1))).map((key) => {
    const monthRecords = records.filter((r) => monthKeyOf(r.start_date) === key);
    return {
      key,
      label: monthLabel(key),
      premium: monthRecords.reduce((sum, r) => sum + (r.premium || 0), 0),
      count: monthRecords.length,
    };
  });
}

// Uma linha por vendedor da equipe. O apelido cadastrado no sistema é o nome exibido.
export function buildSellerRows(records = [], sellers = [], referenceKey = currentMonthKey()) {
  const sellerNames = new Map(
    sellers.map((s) => [s.email, s.nickname || s.display_name || s.full_name || s.email])
  );
  const rows = new Map();

  const rowFor = (email, fallbackName) => {
    if (!rows.has(email)) {
      rows.set(email, {
        email,
        name: sellerNames.get(email) || fallbackName || "Sem vendedor",
        monthCount: 0,
        monthPremium: 0,
        totalCount: 0,
        totalPremium: 0,
      });
    }
    return rows.get(email);
  };

  sellers.forEach((s) => rowFor(s.email, s.full_name));

  records.forEach((r) => {
    const row = rowFor(r.salesperson_email || "sem-vendedor", r.salesperson_name);
    row.totalCount += 1;
    row.totalPremium += r.premium || 0;
    if (monthKeyOf(r.start_date) === referenceKey) {
      row.monthCount += 1;
      row.monthPremium += r.premium || 0;
    }
  });

  return [...rows.values()].sort(
    (a, b) => b.monthPremium - a.monthPremium || b.totalPremium - a.totalPremium
  );
}

const CLOSED_STAGES = new Set(["won", "lost", "perdido"]);

// Contatos pendentes do CRM: retorno agendado e não concluído.
export function pendingCrmContacts(opportunities = [], today = todayISO()) {
  return opportunities
    .filter((o) => !o.is_draft && !o.agenda_concluded && !CLOSED_STAGES.has(o.stage))
    .map((o) => {
      const due = (o.next_followup || "").slice(0, 10);
      return { ...o, due, daysLate: due ? daysDiff(due, today) : null };
    })
    .filter((o) => o.due)
    .sort((a, b) => a.due.localeCompare(b.due));
}

export function pendingTasks(tasks = []) {
  return tasks
    .filter((t) => !t.completed)
    .map((t) => ({ ...t, due: (t.due_date || "").slice(0, 10) }))
    .sort((a, b) => {
      if (!a.due) return 1;
      if (!b.due) return -1;
      return a.due.localeCompare(b.due);
    });
}