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
  ["BRADESCO", "#C8102E"], ["BVIX", "#7A1A2E"], ["HDI", "#0B7A3E"], ["ALLIANZ", "#0A3A82"],
  ["MAPFRE", "#D4382C"], ["ESSOR", "#1AA3A3"], ["OUTROS", "#A7B2C4"],
]);
export const dashboardInsurerColor = (name) => insurerTones.get(String(name).trim().toUpperCase()) || getInsurerColor(name);