// Formata datas/horas sempre no fuso horário de Brasília (America/Sao_Paulo),
// independente do fuso do navegador do usuário.

export function formatDateTimeBR(date) {
  if (!date) return "-";
  return new Date(date).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export function formatDateBR(date) {
  if (!date) return "-";
  return new Date(date).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}