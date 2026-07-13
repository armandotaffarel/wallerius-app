// Normaliza valores de "Ramo" que vêm de importações de Excel, unificando
// descrições específicas (ex: "PIVÔ", "03 PIVÔS") sob o ramo correto.
export const RAMO_NORMALIZATION_MAP = {
  "PIVÔ": "EQUIPAMENTO",
  "PIVO": "EQUIPAMENTO",
  "03 PIVÔS": "EQUIPAMENTO",
  "03 PIVOS": "EQUIPAMENTO",
  "INDIVIDUAL": "AUTO",
  "AUTO INDIVIDUAL": "AUTO",
  "MULTI RISCO": "MULTIRISCO RURAL",
  "FROTA": "FROTA",
};

export function normalizeRamo(rawLine) {
  if (!rawLine) return "Outros";
  const key = rawLine.trim().toUpperCase();
  return RAMO_NORMALIZATION_MAP[key] || key;
}