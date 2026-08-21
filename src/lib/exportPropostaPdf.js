import { jsPDF } from "jspdf";
import { loadImageAsDataUrl } from "./exportQuotePdf";

const SEGUROS_LOGO_URL = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/b9ba8cd95_download1.png";
const C_NAVY = [15, 23, 42];
const C_BLUE = [37, 99, 235];
const C_GRAY = [107, 114, 128];
const C_LIGHT = [248, 250, 252];
const C_BORDER = [226, 232, 240];
const C_WHITE = [255, 255, 255];
const C_BLACK = [17, 24, 39];

const fmtCurrency = (v) => v == null ? "—" : `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
const fmtDate = (d) => {
  if (!d) return "";
  const s = String(d);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, dd] = s.split("T")[0].split("-");
    return `${dd}/${m}/${y}`;
  }
  return s;
};

export async function buildPropostaPdf(proposta) {
  const segurosLogo = await loadImageAsDataUrl(SEGUROS_LOGO_URL).catch(() => null);
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  // Header
  if (segurosLogo) { try { doc.addImage(segurosLogo, "PNG", 14, 8, 42, 13); } catch {} }
  doc.setDrawColor(...C_BLUE); doc.setLineWidth(0.6); doc.line(14, 26, 196, 26); doc.setLineWidth(0.2);
  doc.setTextColor(...C_GRAY); doc.setFontSize(8); doc.setFont(undefined, "normal");
  doc.text("PROPOSTA DE SEGUROS", 196, 11, { align: "right" });
  doc.setTextColor(...C_NAVY); doc.setFontSize(10); doc.setFont(undefined, "bold");
  doc.text(proposta.numero || "", 196, 18, { align: "right" });

  let y = 34;
  // Título
  doc.setTextColor(...C_NAVY); doc.setFontSize(18); doc.setFont(undefined, "bold");
  doc.text(`Proposta ${proposta.ramo_codigo || ""}`, 14, y);
  doc.setFontSize(11); doc.setTextColor(...C_GRAY); doc.setFont(undefined, "normal");
  doc.text(proposta.ramo_nome || "", 14, y + 6);
  y += 14;

  // Box cliente
  doc.setFillColor(...C_LIGHT); doc.roundedRect(14, y, 182, 30, 2, 2, "F");
  doc.setTextColor(...C_NAVY); doc.setFontSize(9); doc.setFont(undefined, "bold");
  doc.text("DADOS DO CLIENTE", 18, y + 7);
  doc.setFont(undefined, "normal"); doc.setFontSize(9); doc.setTextColor(...C_BLACK);
  doc.text(`Nome: ${proposta.cliente_nome || "—"}`, 18, y + 14);
  doc.text(`CPF/CNPJ: ${proposta.cliente_cpf_cnpj || "—"}`, 110, y + 14);
  doc.text(`Telefone: ${proposta.telefone || "—"}`, 18, y + 20);
  doc.text(`E-mail: ${proposta.email || "—"}`, 110, y + 20);
  doc.text(`Vigência: ${fmtDate(proposta.data_inicio)} a ${fmtDate(proposta.data_fim)}`, 18, y + 26);
  y += 36;

  // Dados do ramo
  const d = proposta.dados_ramo || {};
  const ramoEntries = Object.entries(d).filter(([, v]) => v != null && v !== "");
  if (ramoEntries.length) {
    doc.setTextColor(...C_NAVY); doc.setFontSize(10); doc.setFont(undefined, "bold");
    doc.text("DADOS DO RISCO", 14, y); y += 6;
    doc.setFont(undefined, "normal"); doc.setFontSize(9); doc.setTextColor(...C_BLACK);
    ramoEntries.forEach(([k, v], i) => {
      const col = i % 2; const row = Math.floor(i / 2);
      const x = 14 + col * 91;
      const ry = y + row * 6;
      doc.setTextColor(...C_GRAY); doc.text(`${k}:`, x, ry);
      doc.setTextColor(...C_BLACK); doc.text(String(v), x + 32, ry);
    });
    y += Math.ceil(ramoEntries.length / 2) * 6 + 6;
  }

  // Opções
  const opcoes = (proposta.opcoes || []).filter((o) => o.exibir_na_proposta !== false);
  opcoes.forEach((o, i) => {
    if (y > 250) { doc.addPage(); y = 20; }
    doc.setFillColor(...C_NAVY); doc.roundedRect(14, y, 182, 8, 1, 1, "F");
    doc.setTextColor(...C_WHITE); doc.setFontSize(10); doc.setFont(undefined, "bold");
    doc.text(`OPÇÃO ${o.numero} — ${(o.seguradora || "").toUpperCase()}`, 18, y + 5.5);
    y += 11;
    doc.setDrawColor(...C_BORDER); doc.roundedRect(14, y, 182, 22, 1, 1, "S");
    const labels = ["Prêmio Total", "Prêmio Líquido", "IOF"];
    const vals = [fmtCurrency(o.premio_total), fmtCurrency(o.premio_liquido), fmtCurrency(o.iof)];
    labels.forEach((label, idx) => {
      const x = 18 + idx * 60;
      doc.setTextColor(...C_GRAY); doc.setFontSize(7.5); doc.setFont(undefined, "normal");
      doc.text(label.toUpperCase(), x, y + 6);
      doc.setTextColor(...C_NAVY); doc.setFontSize(12); doc.setFont(undefined, "bold");
      doc.text(vals[idx], x, y + 14);
    });
    const pays = [];
    if (o.cartao_credito) pays.push("Cartão de Crédito");
    if (o.boleto) pays.push("Boleto");
    if (o.debito_automatico) pays.push("Débito Automático");
    if (pays.length) {
      doc.setTextColor(...C_GRAY); doc.setFontSize(8); doc.setFont(undefined, "normal");
      doc.text(`Formas de pagamento: ${pays.join(", ")}`, 18, y + 19);
    }
    y += 28;
  });

  // Prepostos
  const prepostos = proposta.prepostos || [];
  if (prepostos.length) {
    doc.setTextColor(...C_NAVY); doc.setFontSize(10); doc.setFont(undefined, "bold");
    doc.text("PREPOSTOS", 14, y); y += 5;
    doc.setFontSize(9); doc.setFont(undefined, "normal"); doc.setTextColor(...C_BLACK);
    prepostos.forEach((p) => {
      doc.text(`${p.preposto_codigo} — ${p.preposto_nome}${p.is_principal ? " (Principal)" : ""}`, 18, y);
      y += 5;
    });
    y += 4;
  }

  // Footer
  doc.setDrawColor(...C_BORDER); doc.line(14, 285, 196, 285);
  doc.setTextColor(...C_GRAY); doc.setFontSize(8); doc.setFont(undefined, "normal");
  doc.text("Wallerius Corretora de Seguros", 14, 290);
  doc.text(`Proposta ${proposta.numero || ""}`, 196, 290, { align: "right" });

  return doc;
}

export function propostaFileName(p) {
  const num = (p.numero || "proposta").replace(/\s+/g, "_");
  return `Proposta_${num}.pdf`;
}