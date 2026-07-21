// Determines whether a branch (ramo) name is the Rural category, which uses
// the dedicated crop/harvest calculator. Every other branch uses the simple
// notes + documents flow.
export function getCategory(ramoName = "") {
  const n = (ramoName || "").toUpperCase();
  if (n.includes("RURAL")) return "rural";
  if (n.includes("EQUIPAMENTO")) return "equipamento";
  return "generico";
}