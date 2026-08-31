// Formata datas/horas sempre no fuso horário de Brasília (America/Sao_Paulo),
// independente do fuso do navegador do usuário.
//
// O campo "created_date" (gerado automaticamente pela plataforma) vem como uma
// string ISO em UTC, mas sem o sufixo "Z" (ex: "2026-07-15T20:15:43.672000").
// Sem o "Z", o motor JS do navegador interpreta a string como horário LOCAL do
// próprio navegador (em vez de UTC), o que fazia o horário exibido variar
// conforme o fuso do computador do usuário. Por isso, forçamos aqui a
// interpretação correta como UTC antes de converter para Brasília.
export function toUtcDate(date) {
  if (typeof date === "string" && !/[Zz]|[+-]\d{2}:?\d{2}$/.test(date)) {
    return new Date(date + "Z");
  }
  return new Date(date);
}

export function formatDateTimeBR(date) {
  if (!date) return "-";
  return toUtcDate(date).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export function formatDateBR(date) {
  if (!date) return "-";
  return toUtcDate(date).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

// Datas sem horário (YYYY-MM-DD vindas de <input type="date">) são interpretadas
// por new Date() como meia-noite UTC, recuando um dia no fuso de Brasília (UTC-3).
// Esta função interpreta a data-only como meia-noite LOCAL, preservando o dia
// correto do vencimento cadastrado. Use para campos date-only (end_date,
// expiry_date, prior_coverage_end, closing_coverage_start, etc.).
export function parseDateOnly(s) {
  if (!s) return null;
  if (typeof s === "string" && /^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export function formatDateOnlyBR(s) {
  const d = parseDateOnly(s);
  return d ? d.toLocaleDateString("pt-BR") : "-";
}