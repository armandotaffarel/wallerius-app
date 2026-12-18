// Processo de endosso dentro da apólice: cada endosso registrado recebe um
// número sequencial (END-01, END-02...) para identificar o que foi feito e
// permitir consulta posterior na própria apólice.
export function nextEndorsementProcessNumber(movements = []) {
  const numbers = (movements || [])
    .map((m) => String(m.endorsement_process_number || "").match(/(\d+)\s*$/))
    .filter(Boolean)
    .map((m) => Number(m[1]));
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1;
  return `END-${String(next).padStart(2, "0")}`;
}