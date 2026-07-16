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