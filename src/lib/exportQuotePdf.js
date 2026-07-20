import { jsPDF } from "jspdf";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR") : "-");
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString("pt-BR") : "-");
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

// Desenha o cabeçalho padrão com as marcas Wallerius Agro e Wallerius Seguros e a faixa de título.
function drawHeader(doc, agroLogo, segurosLogo, title, subtitle) {
  try { doc.addImage(segurosLogo, "PNG", 14, 8, 46, 16); } catch (e) { /* ignore image errors */ }
  try { doc.addImage(agroLogo, "PNG", 150, 8, 46, 16); } catch (e) { /* ignore image errors */ }
  let y = 34;
  doc.setDrawColor(220, 220, 220);
  doc.line(14, y, 196, y);
  y += 10;

  doc.setFillColor(27, 63, 160);
  doc.rect(0, y - 8, 210, 14, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont(undefined, "bold");
  doc.text(title, 105, y, { align: "center" });
  y += 14;
  doc.setTextColor(90, 90, 90);
  doc.setFontSize(9);
  doc.setFont(undefined, "normal");
  doc.text(subtitle, 105, y, { align: "center" });
  doc.setTextColor(0, 0, 0);
  y += 12;
  return y;
}

// Cabeçalho exclusivo da proposta ao segurado: apenas a marca Wallerius Seguros, centralizada.
function drawSegurosHeader(doc, segurosLogo, title, subtitle) {
  try { doc.addImage(segurosLogo, "PNG", 80, 8, 50, 18); } catch (e) { /* ignore image errors */ }
  let y = 34;
  doc.setDrawColor(220, 220, 220);
  doc.line(14, y, 196, y);
  y += 10;

  doc.setFillColor(27, 63, 160);
  doc.rect(0, y - 8, 210, 14, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont(undefined, "bold");
  doc.text(title, 105, y, { align: "center" });
  y += 14;
  doc.setTextColor(90, 90, 90);
  doc.setFontSize(9);
  doc.setFont(undefined, "normal");
  doc.text(subtitle, 105, y, { align: "center" });
  doc.setTextColor(0, 0, 0);
  y += 12;
  return y;
}

// Proposta formatada para envio direto ao segurado, com a marca Wallerius Seguros,
// organizada em: Dados do Segurado -> Dados do Veículo e Coberturas -> Parcelamento.
export async function exportQuoteClientPdf(quote, proposals = []) {
  const segurosLogo = await loadImageAsDataUrl(SEGUROS_LOGO_URL);

  const doc = new jsPDF();
  const d = quote.details || {};
  const closing = quote.closing || {};
  const accepted = proposals.find((p) => p.id === quote.accepted_proposal_id);
  const pdfData = quote.client_pdf_data || {};
  const coverages = pdfData.coverages?.length ? pdfData.coverages : (accepted?.coverages ? [accepted.coverages] : (d.coverages?.length ? d.coverages : []));
  const assistances = pdfData.assistances?.length ? pdfData.assistances : (accepted?.assistances ? [accepted.assistances] : []);
  const items = pdfData.items?.length ? pdfData.items : [];

  let y = drawSegurosHeader(doc, segurosLogo, "Proposta de Seguro", `Processo Nº ${quote.process_number || "-"}  •  Emitido em ${new Date().toLocaleDateString("pt-BR")}`);

  const checkPageBreak = (needed = 10) => {
    if (y + needed > 280) {
      doc.addPage();
      y = drawSegurosHeader(doc, segurosLogo, "Proposta de Seguro", `Processo Nº ${quote.process_number || "-"} (continuação)`);
    }
  };

  const addLine = (label, value) => {
    checkPageBreak();
    doc.setFont(undefined, "bold");
    doc.setFontSize(10);
    doc.text(`${label}:`, 18, y);
    doc.setFont(undefined, "normal");
    doc.text(String(value ?? "-"), 70, y);
    y += 7;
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

  // 1) DADOS DO SEGURADO
  addSectionTitle("Dados do Segurado");
  addLine("Nome do Segurado", quote.client_name || closing.insured_name);
  addLine("Tipo de Seguro", quote.type);
  addLine("Renovação", d.is_renewal === true ? "Sim" : d.is_renewal === false ? "Não" : "-");
  addLine("Seguradora", quote.closed_insurer || quote.insurer || accepted?.insurer);
  addLine("Tipo do Veículo", d.vehicle_type);
  addLine("CPF/CNPJ", quote.client_cpf_cnpj || d.client_cpf_cnpj);
  if (d.client_phone) addLine("Telefone", d.client_phone);
  if (quote.insured_email) addLine("E-mail", quote.insured_email);
  if (d.state || d.city) addLine("Localização", [d.city, d.state].filter(Boolean).join(" / "));
  if (d.property_name) addLine("Propriedade", d.property_name);

  // 2) DADOS DO VEÍCULO E COBERTURAS
  addSectionTitle("Dados do Veículo e Coberturas");
  if (d.vehicle_model) addLine("Modelo", d.vehicle_model);
  if (d.vehicle_plate) addLine("Placa", d.vehicle_plate);
  if (d.vehicle_year) addLine("Ano", d.vehicle_year);
  if (closing.start_date) addLine("Início de Vigência", fmtDate(closing.start_date));
  if (closing.end_date) addLine("Fim de Vigência", fmtDate(closing.end_date));
  if (accepted?.deductible) addLine("Franquia", accepted.deductible);

  if (coverages.length) {
    checkPageBreak(10);
    doc.setFont(undefined, "bold");
    doc.setFontSize(10);
    doc.text("Coberturas:", 18, y);
    y += 7;
    coverages.forEach((c) => {
      checkPageBreak();
      doc.setFontSize(10);
      doc.setFont(undefined, "normal");
      doc.text(`•  ${c}`, 18, y);
      y += 6.5;
    });
  }

  if (assistances.length) {
    checkPageBreak(10);
    doc.setFont(undefined, "bold");
    doc.setFontSize(10);
    doc.text("Assistências:", 18, y);
    y += 7;
    assistances.forEach((a) => {
      checkPageBreak();
      doc.setFontSize(10);
      doc.setFont(undefined, "normal");
      doc.text(`•  ${a}`, 18, y);
      y += 6.5;
    });
  }

  if (items.length) {
    checkPageBreak(10);
    doc.setFont(undefined, "bold");
    doc.setFontSize(10);
    doc.text("Itens Segurados:", 18, y);
    y += 7;
    items.forEach((it) => {
      checkPageBreak();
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

  if (d.culture || d.area_ha) {
    addSectionTitle("Dados da Lavoura");
    if (d.culture) addLine("Cultura", d.culture);
    if (d.modality) addLine("Modalidade", d.modality);
    if (d.area_ha) addLine("Área Segurada (ha)", d.area_ha);
    if (d.productivity) addLine("Produtividade (sc/ha)", d.productivity);
    if (d.harvest) addLine("Safra", d.harvest);
    if (d.coverage_level) addLine("Nível de Cobertura", `${d.coverage_level}%`);
  }

  if (pdfData.notes) {
    addSectionTitle("Observações");
    checkPageBreak(16);
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    const noteLines = doc.splitTextToSize(pdfData.notes, 178);
    doc.text(noteLines, 18, y);
    y += noteLines.length * 5.5;
  }

  // 3) PARCELAMENTO
  addSectionTitle("Parcelamento");
  addLine("Prêmio Total", fmtMoney(quote.total_premium || quote.premium_estimate));
  addLine("Forma de Pagamento", quote.payment_method || "-");
  if (quote.due_day) addLine("Dia de Vencimento", quote.due_day);
  if (accepted?.installments_count) addLine("Nº de Parcelas", accepted.installments_count);
  if (accepted?.installment_value) addLine("Valor da Parcela", fmtMoney(accepted.installment_value));

  checkPageBreak(20);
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

  doc.save(`proposta_seguro_${quote.process_number || quote.id}.pdf`);
}

// PDF interno com o detalhamento completo do processo, para uso da equipe Wallerius.
export async function exportQuotePdf(quote, proposals = []) {
  const [agroLogo, segurosLogo] = await Promise.all([
    loadImageAsDataUrl(AGRO_LOGO_URL),
    loadImageAsDataUrl(SEGUROS_LOGO_URL),
  ]);

  const doc = new jsPDF();
  const d = quote.details || {};
  const closing = quote.closing || {};
  const transmission = quote.transmission_data || {};
  const accepted = proposals.find((p) => p.id === quote.accepted_proposal_id);

  let y = drawHeader(doc, agroLogo, segurosLogo, "Detalhamento do Processo", `Processo Nº ${quote.process_number || "-"}  •  Gerado em ${new Date().toLocaleString("pt-BR")}`);

  const checkPageBreak = (needed = 10) => {
    if (y + needed > 280) {
      doc.addPage();
      y = drawHeader(doc, agroLogo, segurosLogo, "Detalhamento do Processo", `Processo Nº ${quote.process_number || "-"} (continuação)`);
    }
  };

  const addLine = (label, value) => {
    if (value === undefined || value === null || value === "") return;
    checkPageBreak();
    doc.setFont(undefined, "bold");
    doc.setFontSize(10);
    doc.text(`${label}:`, 18, y);
    doc.setFont(undefined, "normal");
    doc.text(String(value), 70, y);
    y += 7;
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

  addSectionTitle("Dados do Cliente");
  addLine("Cliente", quote.client_name || closing.insured_name);
  addLine("CPF/CNPJ", quote.client_cpf_cnpj || d.client_cpf_cnpj);
  addLine("Telefone", d.client_phone);
  addLine("E-mail", quote.insured_email);
  addLine("Estado", d.state);
  addLine("Município", d.city);
  addLine("Propriedade", d.property_name);

  addSectionTitle("Responsáveis pelo Processo");
  addLine("Vendedor", quote.salesperson_name || quote.salesperson_email);
  addLine("Preposto", quote.preposto_name || quote.preposto_email);
  addLine("Operador de Cotação", quote.operator_name || quote.operator_email);
  addLine("Operador de Transmissão", quote.transmission_operator_name || quote.transmission_operator_email);
  addLine("Prioridade", quote.priority);

  addSectionTitle("Dados do Seguro");
  addLine("Ramo", quote.type);
  addLine("Seguradora", quote.closed_insurer || quote.insurer || accepted?.insurer);
  addLine("Status do Processo", quote.status);
  addLine("Prêmio Estimado", fmtMoney(quote.premium_estimate));
  addLine("Prêmio Líquido", quote.net_premium ? fmtMoney(quote.net_premium) : null);
  addLine("Prêmio Total", quote.total_premium ? fmtMoney(quote.total_premium) : null);
  addLine("Comissão Trabalhada", quote.worked_commission ? fmtMoney(quote.worked_commission) : null);
  addLine("% Comissão Trabalhada", quote.commission_rate_worked ? `${quote.commission_rate_worked}%` : null);
  if (accepted) {
    addLine("Franquia", accepted.deductible);
    addLine("Coberturas", accepted.coverages);
    addLine("Assistências", accepted.assistances);
  }
  addLine("Início de Vigência", closing.start_date ? fmtDate(closing.start_date) : null);
  addLine("Fim de Vigência", closing.end_date ? fmtDate(closing.end_date) : null);
  addLine("Forma de Pagamento", quote.payment_method);
  addLine("Dia de Vencimento", quote.due_day);
  addLine("Nº da Apólice", transmission.policy_number);
  addLine("Emissão da Apólice", quote.policy_issued_at ? fmtDateTime(quote.policy_issued_at) : null);

  if (quote.insurer_negotiation_note) {
    addSectionTitle("Negociação com a Seguradora");
    addLine("Em negociação desde", fmtDateTime(quote.insurer_negotiation_since));
    checkPageBreak(16);
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    const negLines = doc.splitTextToSize(quote.insurer_negotiation_note, 180);
    doc.text(negLines, 18, y);
    y += negLines.length * 6;
  }

  if (quote.status === "negocio_perdido" && quote.lost_reason) {
    addSectionTitle("Motivo da Perda");
    checkPageBreak(16);
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    const lostLines = doc.splitTextToSize(quote.lost_reason, 180);
    doc.text(lostLines, 18, y);
    y += lostLines.length * 6;
  }

  if (d.culture || d.area_ha) {
    addSectionTitle("Dados Rurais");
    addLine("Cultura", d.culture);
    addLine("Modalidade", d.modality);
    addLine("Área Segurada (ha)", d.area_ha);
    addLine("Produtividade (sc/ha)", d.productivity);
    addLine("Safra", d.harvest);
    addLine("Nível de Cobertura", d.coverage_level ? `${d.coverage_level}%` : null);
  }

  if (d.notes) {
    addSectionTitle("Observações do Cadastro");
    checkPageBreak(16);
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    const lines = doc.splitTextToSize(d.notes, 180);
    doc.text(lines, 18, y);
    y += lines.length * 6;
  }

  doc.save(`processo_${quote.process_number || quote.id}.pdf`);
}