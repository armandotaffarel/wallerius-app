import { jsPDF } from "jspdf";
import { loadImageAsDataUrl } from "./exportQuotePdf";

const AGRO_LOGO_URL = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/a8cccdb53_image-removebg-preview.png";
const SEGUROS_LOGO_URL = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/b9ba8cd95_download1.png";

export const DEFAULT_TECHNICAL_NOTICE = "Esta apresentação possui caráter informativo e comercial, baseada nas condições e informações disponíveis no momento da cotação. A contratação do seguro está sujeita à análise, aceitação e emissão pela seguradora. Em caso de divergência, prevalecerão as condições gerais, especiais e particulares da apólice emitida pela seguradora.";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR") : "-");

function drawHeader(doc, segurosLogo, agroLogo, subtitle) {
  try { doc.addImage(segurosLogo, "PNG", 14, 8, 46, 16); } catch (e) { /* ignore */ }
  try { doc.addImage(agroLogo, "PNG", 150, 8, 46, 16); } catch (e) { /* ignore */ }
  let y = 34;
  doc.setDrawColor(220, 220, 220);
  doc.line(14, y, 196, y);
  y += 10;
  doc.setFillColor(27, 63, 160);
  doc.rect(0, y - 8, 210, 14, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont(undefined, "bold");
  doc.text("Apresentação de Cotação", 105, y, { align: "center" });
  y += 14;
  doc.setTextColor(90, 90, 90);
  doc.setFontSize(9);
  doc.setFont(undefined, "normal");
  doc.text(subtitle, 105, y, { align: "center" });
  doc.setTextColor(0, 0, 0);
  y += 12;
  return y;
}

// Monta o documento jsPDF da apresentação de cotação, ocultando seções e campos vazios,
// seguindo a ordem obrigatória: capa, dados básicos, objeto do seguro, opções, coberturas,
// assistências, cláusulas, informações adicionais, observações, aviso técnico e rodapé.
export async function buildPresentationPdf(presentation, quote, settings = {}) {
  const [segurosLogo, agroLogo] = await Promise.all([
    loadImageAsDataUrl(SEGUROS_LOGO_URL),
    loadImageAsDataUrl(AGRO_LOGO_URL),
  ]);

  const p = presentation || {};
  const doc = new jsPDF();

  // ===== CAPA =====
  let cy = 42;
  try { doc.addImage(segurosLogo, "PNG", 20, cy, 78, 26); } catch (e) { /* ignore */ }
  try { doc.addImage(agroLogo, "PNG", 112, cy, 78, 26); } catch (e) { /* ignore */ }
  cy += 42;
  doc.setFillColor(27, 63, 160);
  doc.rect(0, cy - 10, 210, 16, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(19);
  doc.setFont(undefined, "bold");
  doc.text("APRESENTAÇÃO DE COTAÇÃO", 105, cy, { align: "center" });
  cy += 22;
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(11);
  const coverLine = (label, value) => {
    if (!value) return;
    doc.setFont(undefined, "bold");
    doc.text(`${label}:`, 55, cy);
    doc.setFont(undefined, "normal");
    doc.text(String(value), 95, cy);
    cy += 9;
  };
  coverLine("Processo nº", p.process_number || quote?.process_number);
  coverLine("Segurado", p.insured_name);
  coverLine("Tipo de Seguro", p.insurance_type || p.branch);
  coverLine("Data", fmtDate(p.presentation_date || new Date().toISOString()));
  coverLine("Vendedor", p.salesperson_name);
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 90);
  doc.text(settings.broker_name || "Wallerius Corretora de Seguros", 105, 275, { align: "center" });
  doc.setTextColor(0, 0, 0);

  doc.addPage();
  let y = drawHeader(doc, segurosLogo, agroLogo, `Processo Nº ${p.process_number || quote?.process_number || "-"}  •  Gerado em ${new Date().toLocaleString("pt-BR")}`);

  const checkPageBreak = (needed = 10) => {
    if (y + needed > 280) {
      doc.addPage();
      y = drawHeader(doc, segurosLogo, agroLogo, `Processo Nº ${p.process_number || quote?.process_number || "-"} (continuação)`);
    }
  };

  const addSectionTitle = (title) => {
    checkPageBreak(16);
    y += 2;
    doc.setFillColor(235, 239, 249);
    doc.rect(14, y - 5, 182, 8, "F");
    doc.setTextColor(27, 63, 160);
    doc.setFont(undefined, "bold");
    doc.setFontSize(11);
    doc.text(title, 18, y);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(10);
    y += 10;
  };

  const addLine = (label, value) => {
    if (value === undefined || value === null || value === "") return;
    checkPageBreak();
    doc.setFont(undefined, "bold");
    doc.setFontSize(10);
    doc.text(`${label}:`, 18, y);
    doc.setFont(undefined, "normal");
    const lines = doc.splitTextToSize(String(value), 112);
    doc.text(lines, 70, y);
    y += 6.5 * lines.length;
  };

  const addParagraph = (text) => {
    if (!text) return;
    checkPageBreak(16);
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    const lines = doc.splitTextToSize(text, 178);
    doc.text(lines, 18, y);
    y += lines.length * 5.5 + 3;
  };

  // ===== 2) DADOS BÁSICOS =====
  addSectionTitle("Dados Básicos");
  addLine("Segurado", p.insured_name);
  addLine("CPF/CNPJ", p.insured_document);
  addLine("Tipo de Seguro", p.insurance_type);
  addLine("Ramo", p.branch);
  addLine("Seguradora", p.insurer);
  addLine("Produto", p.product);
  addLine("Nº da Proposta", p.proposal_number);
  addLine("Valor do Seguro", p.premium_value);
  addLine("Forma de Pagamento", p.payment_method);
  addLine("Validade da Cotação", p.validity_date ? fmtDate(p.validity_date) : null);
  addLine("Data da Apresentação", p.presentation_date ? fmtDate(p.presentation_date) : null);
  addLine("Vendedor Responsável", p.salesperson_name);
  addLine("Revenda/Canal", p.reseller_name);

  // ===== 3) OBJETO DO SEGURO =====
  const items = (p.items || []).filter((it) => Object.values(it).some((v) => v));
  if (items.length) {
    addSectionTitle("Objeto do Seguro");
    items.forEach((it, i) => {
      checkPageBreak(14);
      doc.setFont(undefined, "bold");
      doc.setFontSize(10);
      doc.text(`Item ${i + 1} — ${[it.type, it.description].filter(Boolean).join(": ") || "-"}`, 18, y);
      y += 6.5;
      doc.setFont(undefined, "normal");
      const details = [
        it.brand && `Marca: ${it.brand}`,
        it.model && `Modelo: ${it.model}`,
        it.year && `Ano: ${it.year}`,
        it.plate && `Placa: ${it.plate}`,
        it.serial_number && `Série: ${it.serial_number}`,
        it.location && `Localização: ${it.location}`,
        it.insured_value && `Valor Segurado: ${it.insured_value}`,
      ].filter(Boolean).join("   •   ");
      if (details) { checkPageBreak(); const lines = doc.splitTextToSize(details, 178); doc.text(lines, 18, y); y += lines.length * 5.5; }
      if (it.notes) { checkPageBreak(); const lines = doc.splitTextToSize(it.notes, 178); doc.text(lines, 18, y); y += lines.length * 5.5; }
      y += 3;
    });
  }

  // ===== 4) OPÇÕES APRESENTADAS =====
  const options = (p.options || []).filter((o) => Object.values(o).some((v) => v));
  if (options.length) {
    addSectionTitle("Opções Apresentadas");
    options.forEach((o, i) => {
      checkPageBreak(14);
      doc.setFont(undefined, "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(27, 63, 160);
      doc.text(`Opção ${i + 1}${o.name ? ` — ${o.name}` : ""}${o.recommended ? "  ★ Recomendada" : ""}`, 18, y);
      doc.setTextColor(0, 0, 0);
      y += 7;
      doc.setFontSize(10);
      const fields = [
        o.insurer && `Seguradora: ${o.insurer}`,
        o.product && `Produto: ${o.product}`,
        o.net_premium && `Prêmio Líquido: ${o.net_premium}`,
        o.total_premium && `Prêmio Total: ${o.total_premium}`,
        o.payment_method && `Pagamento: ${o.payment_method}`,
        o.installments_count && `Parcelas: ${o.installments_count}x`,
        o.installment_value && `Valor da Parcela: ${o.installment_value}`,
        o.deductible && `Franquia: ${o.deductible}`,
      ].filter(Boolean);
      fields.forEach((f) => { checkPageBreak(); doc.setFont(undefined, "normal"); doc.text(f, 18, y); y += 6; });
      if (o.notes) { checkPageBreak(); const lines = doc.splitTextToSize(o.notes, 178); doc.text(lines, 18, y); y += lines.length * 5.5; }
      y += 4;
    });
  }

  // ===== 5) COBERTURAS =====
  const coverages = (p.coverages || []).filter((c) => c.name || c.description);
  if (coverages.length) {
    addSectionTitle("Coberturas");
    coverages.forEach((c) => {
      checkPageBreak(10);
      doc.setFont(undefined, "bold");
      doc.text(`•  ${c.name || "-"}${c.limit ? ` (Limite: ${c.limit})` : ""}`, 18, y);
      y += 6;
      doc.setFont(undefined, "normal");
      if (c.description) { const l = doc.splitTextToSize(c.description, 172); doc.text(l, 22, y); y += l.length * 5.5; }
      if (c.notes) { const l = doc.splitTextToSize(c.notes, 172); doc.text(l, 22, y); y += l.length * 5.5; }
    });
  }

  // ===== 6) ASSISTÊNCIAS =====
  const assistances = (p.assistances || []).filter((a) => a.name || a.description);
  if (assistances.length) {
    addSectionTitle("Assistências");
    assistances.forEach((a) => {
      checkPageBreak(10);
      doc.setFont(undefined, "bold");
      doc.text(`•  ${a.name || "-"}${a.limit ? ` (Limite: ${a.limit})` : ""}`, 18, y);
      y += 6;
      doc.setFont(undefined, "normal");
      if (a.description) { const l = doc.splitTextToSize(a.description, 172); doc.text(l, 22, y); y += l.length * 5.5; }
      if (a.notes) { const l = doc.splitTextToSize(a.notes, 172); doc.text(l, 22, y); y += l.length * 5.5; }
    });
  }

  // ===== 7) CLÁUSULAS AMPARADAS =====
  const clauses = (p.clauses || []).filter((c) => c.name || c.description);
  if (clauses.length) {
    addSectionTitle("Cláusulas Amparadas");
    clauses.forEach((c) => {
      checkPageBreak(10);
      doc.setFont(undefined, "bold");
      doc.text(`•  ${c.name || "-"}`, 18, y);
      y += 6;
      doc.setFont(undefined, "normal");
      if (c.condition) { doc.text(`Condição: ${c.condition}`, 22, y); y += 6; }
      if (c.description) { const l = doc.splitTextToSize(c.description, 172); doc.text(l, 22, y); y += l.length * 5.5; }
      if (c.notes) { const l = doc.splitTextToSize(c.notes, 172); doc.text(l, 22, y); y += l.length * 5.5; }
    });
  }

  // ===== 8) INFORMAÇÕES ADICIONAIS =====
  const infos = (p.additional_infos || []).filter((i) => i.title || i.description);
  if (infos.length) {
    addSectionTitle("Informações Adicionais");
    infos.forEach((i) => {
      checkPageBreak(10);
      doc.setFont(undefined, "bold");
      doc.text(`•  ${i.title || "-"}`, 18, y);
      y += 6;
      doc.setFont(undefined, "normal");
      if (i.description) { const l = doc.splitTextToSize(i.description, 172); doc.text(l, 22, y); y += l.length * 5.5; }
      if (i.notes) { const l = doc.splitTextToSize(i.notes, 172); doc.text(l, 22, y); y += l.length * 5.5; }
    });
  }

  // ===== 9) OBSERVAÇÕES E PRÓXIMOS PASSOS =====
  if (p.general_notes) {
    addSectionTitle("Observações e Próximos Passos");
    addParagraph(p.general_notes);
  }

  // ===== 10) AVISO TÉCNICO =====
  addSectionTitle("Aviso Técnico");
  addParagraph(p.technical_notice || settings.technical_notice || DEFAULT_TECHNICAL_NOTICE);

  // ===== 11) RODAPÉ INSTITUCIONAL =====
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 2; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(settings.contact_text || "Wallerius Corretora de Seguros", 14, 292);
    doc.text(`Página ${i - 1} de ${pageCount - 1}`, 196, 292, { align: "right" });
    doc.setTextColor(0, 0, 0);
  }

  return doc;
}

export function presentationFileName(presentation, quote) {
  const name = (presentation.insured_name || quote?.client_name || "Segurado").replace(/[^\w]+/g, "_");
  return `Apresentacao_Cotacao_${presentation.process_number || quote?.process_number || "processo"}_${name}.pdf`;
}