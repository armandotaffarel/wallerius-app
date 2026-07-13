// Maps insurance branch (ramo) names to a category so the quote wizard
// can request the right fields and compute a reasonable premium.
export function getCategory(ramoName = "") {
  const n = (ramoName || "").toUpperCase();
  if (n.includes("RURAL")) return "rural";
  if (n.includes("AUTO") || n.includes("FROTA")) return "auto";
  if (n.includes("RESIDENC")) return "residencial";
  if (n.includes("EMPRESARIAL")) return "empresarial";
  if (n.includes("VIDA")) return "vida";
  if (n.includes("RESPONSABILIDADE") || n.includes("RC")) return "rc";
  if (n.includes("CARGA")) return "carga";
  return "generico";
}

export const CATEGORY_FIELDS = {
  auto: [
    { key: "vehicle_model", label: "Modelo do Veículo", type: "text" },
    { key: "plate", label: "Placa", type: "text" },
    { key: "manufacture_year", label: "Ano de Fabricação", type: "text" },
    { key: "fipe_value", label: "Valor FIPE (R$)", type: "number" },
    { key: "vehicle_usage", label: "Uso", type: "select", options: ["Particular", "Comercial"] },
  ],
  residencial: [
    { key: "property_type", label: "Tipo de Imóvel", type: "select", options: ["Casa", "Apartamento"] },
    { key: "property_value", label: "Valor do Imóvel (R$)", type: "number" },
    { key: "address", label: "Endereço", type: "text" },
  ],
  empresarial: [
    { key: "business_activity", label: "Atividade da Empresa", type: "text" },
    { key: "cnpj", label: "CNPJ", type: "text" },
    { key: "patrimony_value", label: "Valor do Patrimônio (R$)", type: "number" },
    { key: "annual_revenue", label: "Faturamento Anual (R$)", type: "number" },
  ],
  vida: [
    { key: "insured_value", label: "Capital Segurado (R$)", type: "number" },
    { key: "age", label: "Idade do Segurado", type: "number" },
    { key: "num_lives", label: "Nº de Vidas (se em grupo)", type: "number" },
  ],
  rc: [
    { key: "professional_activity", label: "Atividade / Profissão", type: "text" },
    { key: "coverage_limit", label: "Limite de Cobertura (R$)", type: "number" },
  ],
  carga: [
    { key: "cargo_type", label: "Tipo de Carga", type: "text" },
    { key: "transport_value", label: "Valor Transportado (R$)", type: "number" },
    { key: "route", label: "Rota (Origem → Destino)", type: "text" },
  ],
  generico: [
    { key: "insured_value", label: "Valor Segurado (R$)", type: "number" },
  ],
};

export const BASE_VALUE_KEY = {
  auto: "fipe_value",
  residencial: "property_value",
  empresarial: "patrimony_value",
  vida: "insured_value",
  rc: "coverage_limit",
  carga: "transport_value",
  generico: "insured_value",
};