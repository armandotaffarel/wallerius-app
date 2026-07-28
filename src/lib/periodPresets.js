import { startOfDay, endOfDay, startOfWeek, endOfWeek, subWeeks, startOfMonth, endOfMonth, subMonths } from "date-fns";

// Presets de período usados nos filtros de Fechamentos, Cotações, CRM e Tarefas.
export const PERIOD_PRESETS = [
  { key: "all", label: "Todos" },
  { key: "today", label: "Hoje" },
  { key: "this_week", label: "Esta semana" },
  { key: "last_week", label: "Semana passada" },
  { key: "this_month", label: "Este mês" },
  { key: "last_month", label: "Mês passado" },
  { key: "custom", label: "Personalizado" },
];

// Retorna { start, end } (Date) para o preset escolhido, ou null quando não há filtro ("all").
export function getPeriodRange(key, customRange) {
  const now = new Date();
  switch (key) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now) };
    case "this_week":
      return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
    case "last_week": {
      const lastWeek = subWeeks(now, 1);
      return { start: startOfWeek(lastWeek, { weekStartsOn: 1 }), end: endOfWeek(lastWeek, { weekStartsOn: 1 }) };
    }
    case "this_month":
      return { start: startOfMonth(now), end: endOfMonth(now) };
    case "last_month": {
      const lastMonth = subMonths(now, 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
    }
    case "custom":
      if (!customRange?.start || !customRange?.end) return null;
      return { start: startOfDay(new Date(customRange.start)), end: endOfDay(new Date(customRange.end)) };
    default:
      return null; // "all"
  }
}

export function isDateInRange(dateStr, range) {
  if (!range) return true;
  if (!dateStr) return false;
  // Plain "YYYY-MM-DD" strings must be parsed as local midnight, not UTC midnight —
  // otherwise records shift to the previous day in timezones behind UTC (e.g. Brasil),
  // causing closings to appear to fall outside the selected period.
  const hasTime = typeof dateStr === "string" && dateStr.includes("T");
  const d = new Date(hasTime ? dateStr : `${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return false;
  return d >= range.start && d <= range.end;
}