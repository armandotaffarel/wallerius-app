// Cores de marca das seguradoras brasileiras/usadas no sistema.
// Atribuídas conforme identidade visual de cada seguradora (premissa: hex da cor predominante).
// Para aquelas sem identidade consolidada, usamos tons que diferenciam visualmente.
const INSURER_COLORS = {
  AIG: "#d31245", // vermelho AIG
  ALFA: "#0033a0", // azul AlfaSeg
  ALLIANZ: "#003781", // azul navy Allianz
  AXA: "#00008f", // navy AXA
  AZUL: "#005cb9", // azul Azul Seguros
  BB: "#fdce0c", // amarelo Banco do Brasil
  BRADESCO: "#cc092f", // vermelho Bradesco
  BVIX: "#7a1a2e", // vermelho escuro Bradesco Vida
  DARWIN: "#ef7c1c", // laranja Darwin
  ESSOR: "#15a3a3", // teal Essor
  EZZE: "#c0277d", // magenta Ezze
  FAIRFAX: "#d4a017", // dourado Fairfax
  GENTE: "#1a3e6c", // navy Gente
  HDI: "#007a33", // VERDE FORTE HDI
  ITAU: "#ec7000", // laranja Itaú
  JUSTOS: "#ff4d79", // rosa Justos
  MAPFRE: "#cc0000", // VERMELHO Mapfre
  METLIFE: "#0072ce", // azul MetLife
  MITSUI: "#9e1b32", // vermelho escuro Mitsui
  PORTO: "#003da5", // AZUL Porto Seguro
  POTTENCIAL: "#f37021", // laranja Pottencial
  SOMBRERO: "#d4851c", // laranja escuro Sombrero
  SOMPO: "#c8102e", // vermelho Sompo
  SUHAI: "#1f2955", // navy Suhai
  SURA: "#ff6e00", // laranja SURA
  TOKIO: "#aa0015", // vermelho escuro Tokio Marine
  YELLUM: "#3a2d6e", // roxo Yellum
  ZURICH: "#1d1864", // navy Zurich
};
// Aliases para grafias antigas ainda persistentes no banco
INSURER_COLORS["FAIFAX"] = INSURER_COLORS["FAIRFAX"];
INSURER_COLORS["YELUM"] = INSURER_COLORS["YELLUM"];

const DEFAULT_COLOR = "#6b7280";

// Normaliza: caixa alta, remove acentos e sufixos redundantes (SEGUROS, SEGURADORA, S/A, BRASIL)
const normalize = (raw) =>
  String(raw || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+(SEGUROS?|SEGURO|SEGURADORA|S\/A|S\.A\.|BRASIL)$/i, "")
    .replace(/[.\-/]/g, "")
    .trim();

export function getInsurerColor(name) {
  if (!name) return DEFAULT_COLOR;
  return INSURER_COLORS[normalize(name)] || DEFAULT_COLOR;
}