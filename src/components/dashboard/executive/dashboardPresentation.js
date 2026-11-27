import { getInsurerColor } from "@/lib/insurerColors";

const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat("pt-BR");
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

export const formatPremium = (value) => `R$ ${decimal.format(Number(value))}`;
export const formatCount = (value) => integer.format(Number(value || 0));
export const formatPremiumAxis = (value) => `R$ ${compact.format(value)}`;

export const metricLabels = { premio: "Prêmio", comissao: "Comissão", apolices: "Nº de Apólices", cotacoes: "Cotações em Aberto" };
export const groupingLabels = { mes: "Mês", seguradora: "Seguradora", ramo: "Ramo", vendedor: "Vendedor", revenda: "Revenda" };

const insurerTones = new Map([
  ["BRADESCO", "#D6334C"], ["BVIX", "#7A2E45"], ["HDI", "#1F8F5F"], ["ALLIANZ", "#1F4E9E"],
  ["MAPFRE", "#C36047"], ["ESSOR", "#248D8A"], ["OUTROS", "#B8C2D3"],
]);
export const dashboardInsurerColor = (name) => insurerTones.get(String(name).trim().toUpperCase()) || getInsurerColor(name);