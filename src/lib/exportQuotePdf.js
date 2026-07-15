import { jsPDF } from "jspdf";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR") : "-");
const fmtMoney = (v) => (v || v === 0 ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-");

const AGRO_LOGO_URL = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/a8cccdb53_image-removebg-preview.png";
const SEGUROS_LOGO_URL = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/b9ba8cd95_download1.png";

function loadImageAsDataUrl(url) {
  return fetch(url)
    .then((res) => res.blob())
    .then((blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    }));
}

// PDF profissional, formatado para envio direto ao segurado, com as marcas Wallerius Agro e Wallerius Seguros.
export async function exportQuoteClientPdf(quote, proposals = []) {
  const [agroLogo, segurosLogo] = await Promise.all([
    loadImageAsDataUrl(AGRO_LOGO_URL),
    loadImageAsDataUrl(SEGUROS_LOGO_URL),
  ]);

  const doc = new jsPDF();
  const d = quote.details || {};
  const closing = quote.closing || {};
  const accepted = proposals.find((p) => p.id === quote.accepted_proposal_id);
  const pdfData = quote.client_pdf_data || {};
  const coverages = pdfData.coverages?.length ? pdfData.coverages : (accepted?.coverages ? [accepted.coverages] : []);
  const assistances = pdfData.assistances?.length ? pdfData.assistances : (accepted?.assistances ? [accepted.assistances] : []);
  const items = pdfData.items?.length ? pdfData.items : [];
  let y = 0;

  // Cabeçalho com as duas marcas em fundo branco
  try { doc.addImage(segurosLogo, "PNG", 14, 8, 46, 16); } catch (e) { /* ignore image errors */ }
  try { doc.addImage(agroLogo, "PNG", 150, 8, 46, 16); } catch (e) { /* ignore image errors */ }
  y = 34;
  doc.setDrawColor(220, 220, 220);
  doc.line(14, y, 196, y);
  y += 10;

  doc.setFillColor(27, 63, 160);
  doc.rect(0, y - 8, 210, 14, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont(undefined, "bold");
  doc.text("Resumo da Cotação de Seguro", 105, y, { align: "center" });
  y += 14;
  doc.setTextColor(90, 90, 90);
  doc.setFontSize(9);
  doc.setFont(undefined, "normal");
  doc.text(`Processo Nº ${quote.process_number || "-"}  •  Emitido em ${new Date().toLocaleDateString("pt-BR")}`, 105, y, { align: "center" });
  doc.setTextColor(0, 0, 0);
  y += 12;

  const addLine = (label, value) => {
    doc.setFont(undefined, "bold");
    doc.setFontSize(10);
    doc.text(`${label}:`, 18, y);
    doc.setFont(undefined, "normal");
    doc.text(String(value ?? "-"), 70, y);
    y += 7;
  };

  const addSectionTitle = (title) => {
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

  addSectionTitle("Dados do Segurado");
  addLine("Nome / Razão Social", quote.client_name || closing.insured_name);
  addLine("CPF/CNPJ", quote.client_cpf_cnpj || d.client_cpf_cnpj);
  if (d.client_phone) addLine("Telefone", d.client_phone);
  if (d.state || d.city) addLine("Localização", [d.city, d.state].filter(Boolean).join(" / "));
  if (d.property_name) addLine("Propriedade", d.property_name);

  addSectionTitle("Resumo do Seguro");
  addLine("Ramo", quote.type);
  addLine("Seguradora", quote.closed_insurer || quote.insurer || accepted?.insurer);
  addLine("Prêmio Total", fmtMoney(quote.total_premium || quote.premium_estimate));
  if (closing.start_date) addLine("Início de Vigência", fmtDate(closing.start_date));
  if (closing.end_date) addLine("Fim de Vigência", fmtDate(closing.end_date));
  if (quote.payment_method) addLine("Forma de Pagamento", quote.payment_method);
  if (quote.due_day) addLine("Dia de Vencimento", quote.due_day);
  if (accepted?.deductible) addLine("Franquia", accepted.deductible);

  if (coverages.length) {
    addSectionTitle("Coberturas");
    coverages.forEach((c) => {
      doc.setFontSize(10);
      doc.text(`•  ${c}`, 18, y);
      y += 6.5;
    });
  }

  if (assistances.length) {
    addSectionTitle("Assistências");
    assistances.forEach((a) => {
      doc.setFontSize(10);
      doc.text(`•  ${a}`, 18, y);
      y += 6.5;
    });
  }

  if (items.length) {
    addSectionTitle("Itens Segurados");
    items.forEach((it) => {
      doc.setFont(undefined, "bold");
      doc.setFontSize(10);
      doc.text(`${it.type ? it.type + " — " : ""}${it.description || ""}`, 18, y);
      if (it.value) {
        doc.setFont(undefined, "normal");
        doc.text(String(it.value), 178, y, { align: "right" });
      }
      y += 6.5;
    });
  }

  if (pdfData.notes) {
    addSectionTitle("Observações");
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    const noteLines = doc.splitTextToSize(pdfData.notes, 178);
    doc.text(noteLines, 18, y);
    y += noteLines.length * 5.5;
  }

  if (d.culture || d.area_ha) {
    addSectionTitle("Dados da Lavoura");
    if (d.culture) addLine("Cultura", d.culture);
    if (d.modality) addLine("Modalidade", d.modality);
    if (d.area_ha) addLine("Área Segurada (ha)", d.area_ha);
    if (d.productivity) addLine("Produtividade (sc/ha)", d.productivity);
    if (d.harvest) addLine("Safra", d.harvest);
    if (d.coverage_level) addLine("Nível de Cobertura", `${d.coverage_level}%`);
  }

  y += 10;
  doc.setDrawColor(220, 220, 220);
  doc.line(14, y, 196, y);
  y += 8;
  doc.setFontSize(8.5);
  doc.setTextColor(110, 110, 110);
  const footerLines = doc.splitTextToSize(
    "Este documento é um resumo informativo da cotação/apólice contratada junto à Wallerius Seguros. Em caso de dúvidas sobre coberturas, vigência ou condições contratuais, entre em contato com seu corretor responsável.",
    182
  );
  doc.text(footerLines, 14, y);

  doc.save(`resumo_seguro_${quote.process_number || quote.id}.pdf`);
}

export function exportQuotePdf(quote, proposals = []) {
  const doc = new jsPDF();
  const d = quote.details || {};
  const closing = quote.closing || {};
  const accepted = proposals.find((p) => p.id === quote.accepted_proposal_id);
  let y = 20;

  const addLine = (label, value) => {
    doc.setFont(undefined, "bold");
    doc.text(`${label}:`, 14, y);
    doc.setFont(undefined, "normal");
    doc.text(String(value ?? "-"), 65, y);
    y += 7;
  };

  const addSectionTitle = (title) => {
    y += 3;
    doc.setFillColor(27, 63, 160);
    doc.rect(14, y - 5, 182, 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, "bold");
    doc.setFontSize(11);
    doc.text(title, 16, y);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(10);
    y += 8;
  };

  // Title
  doc.setFontSize(16);
  doc.setFont(undefined, "bold");
  doc.text(`Processo Nº ${quote.process_number || "-"}`, 14, y);
  y += 8;
  doc.setFontSize(10);
  doc.setFont(undefined, "normal");
  doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 14, y);
  y += 10;

  addSectionTitle("Dados do Cliente");
  addLine("Cliente", quote.client_name || closing.insured_name);
  addLine("CPF/CNPJ", quote.client_cpf_cnpj || d.client_cpf_cnpj);
  addLine("Telefone", d.client_phone);
  addLine("Estado", d.state);
  addLine("Município", d.city);
  if (d.property_name) addLine("Propriedade", d.property_name);

  addSectionTitle("Dados do Seguro");
  addLine("Ramo", quote.type);
  addLine("Seguradora", quote.closed_insurer || quote.insurer || accepted?.insurer);
  addLine("Status do Processo", quote.status);
  addLine("Prêmio Estimado", fmtMoney(quote.premium_estimate));
  if (quote.net_premium) addLine("Prêmio Líquido", fmtMoney(quote.net_premium));
  if (quote.total_premium) addLine("Prêmio Total", fmtMoney(quote.total_premium));
  if (accepted) {
    addLine("Franquia", accepted.deductible);
    addLine("Coberturas", accepted.coverages);
    addLine("Assistências", accepted.assistances);
  }
  if (closing.start_date) addLine("Início de Vigência", fmtDate(closing.start_date));
  if (closing.end_date) addLine("Fim de Vigência", fmtDate(closing.end_date));
  if (quote.payment_method) addLine("Forma de Pagamento", quote.payment_method);
  if (quote.due_day) addLine("Dia de Vencimento", quote.due_day);

  if (d.culture || d.area_ha) {
    addSectionTitle("Dados Rurais");
    if (d.culture) addLine("Cultura", d.culture);
    if (d.modality) addLine("Modalidade", d.modality);
    if (d.area_ha) addLine("Área Segurada (ha)", d.area_ha);
    if (d.productivity) addLine("Produtividade (sc/ha)", d.productivity);
    if (d.harvest) addLine("Safra", d.harvest);
    if (d.coverage_level) addLine("Nível de Cobertura", `${d.coverage_level}%`);
  }

  if (d.notes) {
    addSectionTitle("Observações");
    const lines = doc.splitTextToSize(d.notes, 180);
    doc.text(lines, 14, y);
    y += lines.length * 6;
  }

  doc.save(`processo_${quote.process_number || quote.id}.pdf`);
}