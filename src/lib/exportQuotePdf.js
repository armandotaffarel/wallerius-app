import { jsPDF } from "jspdf";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR") : "-");
const fmtMoney = (v) => (v || v === 0 ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-");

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