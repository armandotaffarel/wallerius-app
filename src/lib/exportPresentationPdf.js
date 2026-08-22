import { jsPDF } from "jspdf";
import { loadImageAsDataUrl } from "./exportQuotePdf";

// ── Logos ────────────────────────────────────────────────────────────────────
const AGRO_LOGO_URL    = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/a8cccdb53_image-removebg-preview.png";
const SEGUROS_LOGO_URL = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/b9ba8cd95_download1.png";

// ── Cores institucionais ──────────────────────────────────────────────────────
const C_NAVY   = [18, 40, 80];    // azul-marinho
const C_BLUE   = [18, 104, 243];  // azul principal
const C_GREEN  = [22, 160, 93];   // verde Wallerius Agro
const C_LIGHT  = [235, 241, 253]; // fundo azul-claro
const C_GRAY   = [110, 112, 133]; // texto secundário
const C_WHITE  = [255, 255, 255];
const C_BLACK  = [20, 24, 40];
const C_BORDER = [220, 225, 235];

export const DEFAULT_TECHNICAL_NOTICE =
  "Esta proposta é uma simulação e está sujeita à análise de risco, inspeção, validação cadastral e às condições gerais da seguradora. Os valores poderão ser alterados até a efetiva transmissão e aceitação do risco.";

// ── Utilitários ───────────────────────────────────────────────────────────────
const fmtDate = (d) => {
  if (!d) return "";
  const s = String(d);
  // yyyy-mm-dd → dd/mm/yyyy
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, dd] = s.split("T")[0].split("-");
    return `${dd}/${m}/${y}`;
  }
  return s;
};

const fmtCurrency = (v) => {
  if (!v && v !== 0) return "";
  const n = typeof v === "string" ? parseFloat(v.replace(/[^\d,.-]/g, "").replace(",", ".")) : Number(v);
  if (isNaN(n)) return String(v);
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const visible = (item) => item.show_in_pdf !== false;

// ── Helpers de desenho ────────────────────────────────────────────────────────
function setColor(doc, rgb, target = "text") {
  if (target === "fill") doc.setFillColor(...rgb);
  else if (target === "draw") doc.setDrawColor(...rgb);
  else doc.setTextColor(...rgb);
}

// Cabeçalho padronizado (logos + linha azul + metadados)
// Layout em 2 linhas, sem overlap:
//  Linha 1 (topo): metadados (rightLabel + nº da proposta) alinhados à direita, ACIMA dos logos
//  Linha 2 (abaixo): os dois logos lado a lado, tamanho reduzido, com proporção preservada e gap
function drawPageHeader(doc, segurosLogo, agroLogo, rightLabel, processNumber) {
  const HEADER_W = 196;
  const RIGHT_X = 196;

  // ── Linha 1: metadados no topo, alinhados à direita (acima dos logos) ──
  setColor(doc, C_GRAY);
  doc.setFontSize(7);
  doc.setFont(undefined, "normal");
  doc.text(rightLabel, RIGHT_X, 7, { align: "right" });
  setColor(doc, C_NAVY);
  doc.setFontSize(8);
  doc.setFont(undefined, "bold");
  doc.text(processNumber || "", RIGHT_X, 11.5, { align: "right" });

  // ── Linha 2: logos lado a lado, reduzidos, sem se tocar (gap grande no centro) ──
  // Altura reduzida; largura calculada a partir da proporção original p/ não distorcer.
  const logoH = 10;
  const segurosW = 44 * (logoH / 14); // ≈ 31,4mm
  const agroW    = 44 * (logoH / 16); // ≈ 27,5mm
  try { doc.addImage(segurosLogo, "PNG", 14, 14, segurosW, logoH); } catch (_) {}
  try { doc.addImage(agroLogo,    "PNG", RIGHT_X - agroW, 14, agroW, logoH); } catch (_) {}

  // Linha de separação abaixo de tudo (texto + logos)
  const headerH = 27;
  setColor(doc, C_BLUE, "draw");
  doc.setLineWidth(0.8);
  doc.line(14, headerH, HEADER_W, headerH);
  doc.setLineWidth(0.2);

  return headerH + 4; // 31 — mesma posição de início do restante do documento
}

// Rodapé padronizado
function drawPageFooter(doc, pageNum, totalPages, processNumber, presentationId) {
  const y = 290;
  setColor(doc, C_BORDER, "draw");
  doc.setLineWidth(0.2);
  doc.line(14, y - 3, 196, y - 3);
  setColor(doc, C_GRAY);
  doc.setFontSize(7);
  doc.setFont(undefined, "normal");
  doc.text(`Wallerius Corretora de Seguros  |  Proposta ${processNumber || ""}`, 14, y + 1);
  doc.text(`Página ${pageNum} de ${totalPages}`, 196, y + 1, { align: "right" });
}

// Título de seção com barra lateral azul
function sectionTitle(doc, title, y) {
  setColor(doc, C_BLUE, "fill");
  doc.rect(14, y - 4, 3, 9, "F");
  setColor(doc, C_BLACK);
  doc.setFont(undefined, "bold");
  doc.setFontSize(10);
  doc.text(title.toUpperCase(), 20, y + 2);
  return y + 12;
}

// Bloco cinza-azulado para seção
function sectionBlock(doc, title, y) {
  setColor(doc, C_LIGHT, "fill");
  doc.rect(14, y - 1, 182, 9, "F");
  setColor(doc, C_NAVY);
  doc.setFont(undefined, "bold");
  doc.setFontSize(9.5);
  doc.text(title.toUpperCase(), 17, y + 5);
  return y + 14;
}

// Linha label / valor no estilo do mockup
function infoRow(doc, label, value, x1, x2, y, width = 80) {
  if (!value && value !== 0) return y;
  setColor(doc, C_GRAY);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "normal");
  doc.text(label.toUpperCase(), x1, y);
  setColor(doc, C_BLACK);
  doc.setFontSize(9);
  doc.setFont(undefined, "bold");
  const lines = doc.splitTextToSize(String(value), width);
  doc.text(lines, x1, y + 4.5);
  return y + 4.5 + lines.length * 4.5 + 2;
}

// Tabela de coberturas agrupada por categoria.
// Reutilizada tanto no Quadro Comparativo da 2ª página (coberturas por opção)
// quanto no quadro global de fallback.
function drawCoveragesTable(doc, covList, startY, blockTitle, checkBreak) {
  let y = startY;
  const coverages = (covList || []).filter(visible).filter((c) => c.name);
  if (!coverages.length) return y;

  checkBreak(20);
  y = sectionBlock(doc, blockTitle, y);

  // Cabeçalho
  setColor(doc, C_NAVY, "fill");
  doc.rect(14, y, 182, 8, "F");
  setColor(doc, C_WHITE);
  doc.setFontSize(8);
  doc.setFont(undefined, "bold");
  doc.text("COBERTURA", 17, y + 5.5);
  doc.text("LIMITE / CONDIÇÃO", 105, y + 5.5);
  y += 8;

  // Agrupar por categoria
  const categories = {};
  coverages.forEach((c) => {
    const cat = c.category || "Coberturas";
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(c);
  });

  Object.entries(categories).forEach(([cat, catItems]) => {
    checkBreak(12);
    setColor(doc, [240, 243, 250], "fill");
    doc.rect(14, y, 182, 7, "F");
    setColor(doc, C_BLUE);
    doc.setFontSize(8);
    doc.setFont(undefined, "bold");
    doc.text(cat.toUpperCase(), 17, y + 5);
    y += 7;

    catItems.forEach((c, ci) => {
      const nameLines = doc.splitTextToSize(c.name || "-", 80);
      const limLines  = doc.splitTextToSize(c.limit || c.notes || "-", 80);
      const rowH = Math.max(nameLines.length, limLines.length) * 5 + 5;
      checkBreak(rowH + 2);
      const rowBg = ci % 2 === 0 ? [255, 255, 255] : [248, 250, 253];
      setColor(doc, rowBg, "fill");
      doc.rect(14, y, 182, rowH, "F");
      setColor(doc, C_BORDER, "draw");
      doc.rect(14, y, 182, rowH, "S");
      setColor(doc, C_BLACK);
      doc.setFontSize(8.5);
      doc.setFont(undefined, "normal");
      doc.text(nameLines, 17, y + 5);
      doc.text(limLines, 105, y + 5);
      y += rowH;
    });
  });
  y += 8;
  return y;
}

// ── Gerador principal ─────────────────────────────────────────────────────────
export async function buildPresentationPdf(presentation, quote, settings = {}) {
  const [segurosLogo, agroLogo] = await Promise.all([
    loadImageAsDataUrl(SEGUROS_LOGO_URL),
    loadImageAsDataUrl(AGRO_LOGO_URL),
  ]);

  const p = presentation || {};
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const processNum = p.process_number || quote?.process_number || "";
  const presentationId = `Apresentação v${p.version || 1}`;
  const generatedAt = new Date().toLocaleDateString("pt-BR");

  const rightLabel = `PROPOSTA DE SEGURO  •  Gerada em ${generatedAt}`;

  // ═══════════════════════════════════════════════════════════════════════════
  // PÁGINA 1 — CAPA
  // ═══════════════════════════════════════════════════════════════════════════
  let y = drawPageHeader(doc, segurosLogo, agroLogo, rightLabel, processNum);

  // Bloco hero — azul-marinho
  setColor(doc, C_NAVY, "fill");
  doc.rect(0, y, 210, 52, "F");

  // Ramo (badge verde)
  if (p.branch || p.insurance_type) {
    setColor(doc, C_GREEN, "fill");
    doc.roundedRect(14, y + 6, 50, 7, 2, 2, "F");
    setColor(doc, C_WHITE);
    doc.setFontSize(7.5);
    doc.setFont(undefined, "bold");
    doc.text(`RAMO  •  ${(p.branch || p.insurance_type || "").toUpperCase()}`, 17, y + 11.5);
  }

  // Vigência (box branco à direita)
  if (p.coverage_start || p.coverage_end) {
    setColor(doc, C_WHITE, "fill");
    doc.roundedRect(134, y + 3, 62, 20, 3, 3, "F");
    setColor(doc, C_GRAY);
    doc.setFontSize(7);
    doc.setFont(undefined, "normal");
    doc.text("VIGÊNCIA", 137, y + 9.5);
    setColor(doc, C_NAVY);
    doc.setFontSize(9);
    doc.setFont(undefined, "bold");
    const vig = [fmtDate(p.coverage_start), fmtDate(p.coverage_end)].filter(Boolean).join(" → ");
    doc.text(vig, 137, y + 16.5);
  }

  // Título principal e subtítulo
  setColor(doc, C_WHITE);
  doc.setFontSize(22);
  doc.setFont(undefined, "bold");
  const heroTitle = p.title || "Proposta de Seguro";
  const heroLines = doc.splitTextToSize(heroTitle, 115);
  heroLines.forEach((line, i) => doc.text(line, 14, y + 23 + i * 9));
  if (p.subtitle) {
    setColor(doc, [180, 200, 235]);
    doc.setFontSize(11);
    doc.setFont(undefined, "normal");
    doc.text(p.subtitle, 14, y + 23 + heroLines.length * 9 + 2);
  }
  y += 57;

  // ── DADOS DO CLIENTE ──────────────────────────────────────────────────────
  y += 5;
  y = sectionTitle(doc, "Dados do Cliente", y);

  setColor(doc, C_BORDER, "draw");
  doc.roundedRect(14, y - 2, 182, 30, 2, 2, "S");
  let ry = y + 5;

  infoRow(doc, "Nome / Razão Social", p.insured_name, 18, 80, ry, 80);
  infoRow(doc, "CPF / CNPJ", p.insured_document, 105, 165, ry, 80);
  ry += 14;
  infoRow(doc, "Endereço", p.insured_address || p.insured_city, 18, 80, ry, 80);
  infoRow(doc, "CEP", p.insured_cep, 105, 165, ry, 50);
  y += 35;

  // ── DADOS DO RISCO ────────────────────────────────────────────────────────
  const items = (p.items || []).filter(visible).filter((it) => it.label && it.value);
  if (items.length) {
    y += 4;
    y = sectionTitle(doc, "Dados do Risco", y);
    setColor(doc, C_BORDER, "draw");
    const rowsH = Math.ceil(items.length / 2) * 14 + 8;
    doc.roundedRect(14, y - 2, 182, rowsH, 2, 2, "S");
    let ix = 0;
    for (let row = 0; row < Math.ceil(items.length / 2); row++) {
      const a = items[ix];
      const b = items[ix + 1];
      const rowY = y + 4 + row * 14;
      if (a) infoRow(doc, a.label, a.value, 18, 80, rowY, 80);
      if (b) infoRow(doc, b.label, b.value, 105, 165, rowY, 80);
      ix += 2;
    }
    y += rowsH + 8;
  }

  // ── OPÇÃO PRINCIPAL (resumo na capa) ─────────────────────────────────────
  const activeOptions = (p.options || []).filter(visible);
  if (activeOptions.length) {
    const opt = activeOptions[0];
    y += 2;
    y = sectionTitle(doc, `Opção 1  •  ${opt.insurer || ""}`, y);

    // Card escuro (azul-marinho)
    setColor(doc, C_NAVY, "fill");
    doc.roundedRect(14, y - 2, 182, 26, 3, 3, "F");

    // Seguradora
    setColor(doc, C_GREEN, "fill");
    doc.circle(19, y + 7, 2, "F");
    setColor(doc, C_WHITE);
    doc.setFontSize(8.5);
    doc.setFont(undefined, "bold");
    doc.text((opt.insurer || "").toUpperCase(), 24, y + 9);

    // Prêmio Total
    setColor(doc, [160, 180, 220]);
    doc.setFontSize(7.5);
    doc.setFont(undefined, "normal");
    doc.text("PRÊMIO TOTAL", 18, y + 17);
    setColor(doc, C_WHITE);
    doc.setFontSize(18);
    doc.setFont(undefined, "bold");
    doc.text(opt.total_premium || p.premium_value || "—", 18, y + 26);

    // Franquia
    setColor(doc, [160, 180, 220]);
    doc.setFontSize(7.5);
    doc.setFont(undefined, "normal");
    doc.text(`FRANQUIA ${(opt.deductible_type || "").toUpperCase()}`, 85, y + 17);
    setColor(doc, C_WHITE);
    doc.setFontSize(12);
    doc.setFont(undefined, "bold");
    doc.text(opt.deductible || "—", 85, y + 26);

    // Forma sugerida
    setColor(doc, [160, 180, 220]);
    doc.setFontSize(7.5);
    doc.setFont(undefined, "normal");
    doc.text("FORMA SUGERIDA", 140, y + 17);
    setColor(doc, C_WHITE);
    doc.setFontSize(11);
    doc.setFont(undefined, "bold");
    const pf0 = (opt.payment_forms || [])[0] || {};
    const payText = pf0.installments_count && pf0.installment_value
      ? `${pf0.installments_count}x de ${pf0.installment_value}`
      : pf0.method || opt.payment_method || "—";
    doc.text(payText, 140, y + 24);

    y += 32;

    // Destaques
    const highlights = (opt.highlights || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (highlights.length) {
      y += 4;
      setColor(doc, C_GRAY);
      doc.setFontSize(7.5);
      doc.setFont(undefined, "bold");
      doc.text("DESTAQUES DA PROTEÇÃO", 14, y);
      y += 5;
      const colW = 57;
      highlights.slice(0, 3).forEach((h, hi) => {
        const hx = 14 + hi * (colW + 4);
        setColor(doc, C_LIGHT, "fill");
        doc.roundedRect(hx, y, colW, 18, 2, 2, "F");
        setColor(doc, C_BLUE, "fill");
        doc.rect(hx, y, 2.5, 18, "F");
        // Split into main / sub
        const parts = h.split(/\s(.+)/);
        setColor(doc, C_NAVY);
        doc.setFontSize(9.5);
        doc.setFont(undefined, "bold");
        doc.text(parts[0], hx + 6, y + 7);
        if (parts[1]) {
          setColor(doc, C_GRAY);
          doc.setFontSize(7);
          doc.setFont(undefined, "normal");
          doc.text(parts[1], hx + 6, y + 13);
        }
      });
      y += 22;
    }
  }

  // ── Nota rodapé capa ──────────────────────────────────────────────────────
  setColor(doc, C_LIGHT, "fill");
  doc.roundedRect(14, y + 2, 182, 12, 2, 2, "F");
  setColor(doc, C_BLUE, "fill");
  doc.circle(21, y + 8.5, 3, "F");
  setColor(doc, C_WHITE);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "bold");
  doc.text("i", 21, y + 10, { align: "center" });
  setColor(doc, C_NAVY);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "bold");
  doc.text("Resumo executivo", 27, y + 7);
  setColor(doc, C_GRAY);
  doc.setFont(undefined, "normal");
  doc.text("Os limites, coberturas, assistências e condições completas estão detalhados na página seguinte.", 27, y + 11.5);
  y += 20;

  drawPageFooter(doc, 1, "?", processNum, presentationId);

  // ═══════════════════════════════════════════════════════════════════════════
  // PÁGINAS SEGUINTES — COBERTURAS E CONDIÇÕES
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage();
  y = drawPageHeader(doc, segurosLogo, agroLogo, rightLabel, processNum);

  // Título da 2ª página
  setColor(doc, C_BLACK);
  doc.setFontSize(18);
  doc.setFont(undefined, "bold");
  doc.text("Coberturas e condições", 14, y + 8);
  setColor(doc, C_GRAY);
  doc.setFontSize(8.5);
  doc.setFont(undefined, "normal");
  if (activeOptions.length) {
    const opt0 = activeOptions[0];
    doc.text(`Opção 1  •  ${opt0.insurer || ""}  •  Prêmio total de ${opt0.total_premium || p.premium_value || ""}`, 14, y + 15);
  }

  // Badge "SIMULAÇÃO COMERCIAL"
  setColor(doc, C_LIGHT, "fill");
  doc.roundedRect(155, y + 2, 41, 8, 2, 2, "F");
  setColor(doc, C_BLUE);
  doc.setFontSize(7);
  doc.setFont(undefined, "bold");
  doc.text("SIMULAÇÃO COMERCIAL", 175.5, y + 7.5, { align: "center" });
  y += 25;

  // Função para garantir quebra de página automática
  const checkBreak = (needed = 12) => {
    if (y + needed > 278) {
      drawPageFooter(doc, doc.internal.getNumberOfPages(), "?", processNum, presentationId);
      doc.addPage();
      y = drawPageHeader(doc, segurosLogo, agroLogo, rightLabel, processNum);
    }
  };

  // ── QUADRO DE COBERTURAS ───────────────────────────────────────────────────
  // Preferência: coberturas associadas a cada Opção (preenchidas no card da opção).
  // Fallback: lista global p.coverages (compatibilidade).
  const hasOptionCoverages = activeOptions.some((o) => (o.coverages || []).some((c) => c.name && c.show_in_pdf !== false));
  if (hasOptionCoverages) {
    activeOptions.forEach((opt, oi) => {
      const optCovs = (opt.coverages || []).filter((c) => c.name && c.show_in_pdf !== false);
      if (!optCovs.length) return;
      const title = `Coberturas • Opção ${oi + 1}${opt.recommended ? " (Recomendada)" : ""}${opt.insurer ? ` — ${opt.insurer}` : ""}`;
      y = drawCoveragesTable(doc, optCovs, y, title, checkBreak);
    });
  } else {
    y = drawCoveragesTable(doc, p.coverages || [], y, "Quadro Comparativo", checkBreak);
  }

  // ── ASSISTÊNCIAS ───────────────────────────────────────────────────────────
  const assistances = [
    ...activeOptions.flatMap((o) => o.assistances || []),
    ...(p.assistances || [])
  ].filter(visible).filter((a) => a.name);
  if (assistances.length) {
    checkBreak(20);
    y = sectionBlock(doc, "Assistências e Serviços", y);
    assistances.forEach((a) => {
      checkBreak(10);
      setColor(doc, C_NAVY);
      doc.setFontSize(8.5);
      doc.setFont(undefined, "bold");
      doc.text(`• ${a.name}`, 17, y);
      const detail = [a.limit, a.uses, a.description].filter(Boolean).join("  —  ");
      if (detail) {
        setColor(doc, C_GRAY);
        doc.setFontSize(8);
        doc.setFont(undefined, "normal");
        const dl = doc.splitTextToSize(detail, 170);
        doc.text(dl, 22, y + 4.5);
        y += 4.5 + dl.length * 4 + 3;
      } else {
        y += 7;
      }
    });
    y += 5;
  }

  // ── FORMAS DE PAGAMENTO ────────────────────────────────────────────────────
  if (activeOptions.length) {
    const paySource = activeOptions.find((o) => o.recommended) || activeOptions[0];
    const newForms = (paySource.payment_forms || []).filter((pf) => pf.method || pf.installments_count);
    const legacyForms = activeOptions
      .filter((o) => o.payment_method || (o.installments_count && o.installment_value))
      .map((o) => ({ method: o.payment_method, installments_count: o.installments_count, installment_value: o.installment_value }));
    const forms = newForms.length ? newForms : legacyForms;
    if (forms.length) {
      checkBreak(28);
      setColor(doc, C_GRAY);
      doc.setFontSize(7.5);
      doc.setFont(undefined, "bold");
      doc.text("FORMAS DE PAGAMENTO DISPONÍVEIS", 14, y);
      y += 7;

      const colW = 56;
      forms.slice(0, 3).forEach((o, oi) => {
        const cx = 14 + oi * (colW + 4);
        setColor(doc, C_LIGHT, "fill");
        doc.roundedRect(cx, y, colW, 18, 2, 2, "F");
        // check icon
        setColor(doc, C_BLUE, "fill");
        doc.roundedRect(cx + 3, y + 3, 6, 6, 1, 1, "F");
        setColor(doc, C_WHITE);
        doc.setFontSize(7);
        doc.setFont(undefined, "bold");
        doc.text("✓", cx + 4.5, y + 7.5);
        setColor(doc, C_NAVY);
        doc.setFontSize(8.5);
        doc.setFont(undefined, "bold");
        const pm = o.method || `Forma ${oi + 1}`;
        doc.text(pm, cx + 12, y + 7);
        setColor(doc, C_GRAY);
        doc.setFontSize(7.5);
        doc.setFont(undefined, "normal");
        const payStr = o.installments_count && o.installment_value
          ? `${o.installments_count}x de ${o.installment_value}`
          : "";
        if (payStr) doc.text(payStr, cx + 12, y + 13);
      });
      y += 24;
    }
  }

  // ── CLÁUSULAS ─────────────────────────────────────────────────────────────
  const clauses = [
    ...activeOptions.flatMap((o) => o.clauses || []),
    ...(p.clauses || [])
  ].filter(visible).filter((c) => c.title || c.text);
  if (clauses.length) {
    checkBreak(16);
    y = sectionTitle(doc, "Cláusulas", y);
    clauses.forEach((c) => {
      checkBreak(12);
      setColor(doc, C_NAVY);
      doc.setFontSize(8.5);
      doc.setFont(undefined, "bold");
      doc.text(`• ${c.title || "Cláusula"}`, 17, y);
      y += 5.5;
      if (c.text) {
        setColor(doc, C_BLACK);
        doc.setFontSize(8);
        doc.setFont(undefined, "normal");
        const tl = doc.splitTextToSize(c.text, 174);
        tl.forEach((line) => { checkBreak(5); doc.text(line, 22, y); y += 4.5; });
      }
      y += 3;
    });
    y += 4;
  }

  // ── INFORMAÇÕES ADICIONAIS ────────────────────────────────────────────────
  const infos = (p.additional_infos || []).filter(visible).filter((i) => i.title || i.description);
  if (infos.length) {
    checkBreak(16);
    y = sectionTitle(doc, "Informações Adicionais", y);
    infos.forEach((i) => {
      checkBreak(10);
      if (i.title) {
        setColor(doc, C_NAVY);
        doc.setFontSize(8.5);
        doc.setFont(undefined, "bold");
        doc.text(`• ${i.title}`, 17, y);
        y += 5.5;
      }
      if (i.description) {
        setColor(doc, C_BLACK);
        doc.setFontSize(8);
        doc.setFont(undefined, "normal");
        const dl = doc.splitTextToSize(i.description, 174);
        dl.forEach((line) => { checkBreak(5); doc.text(line, 22, y); y += 4.5; });
      }
      y += 3;
    });
    y += 4;
  }

  // ── BLOCO INFERIOR: Informações Importantes + Atendimento ────────────────
  checkBreak(45);
  const bottomY = y + 2;
  const noticeText = p.technical_notice || settings.technical_notice || DEFAULT_TECHNICAL_NOTICE;
  const noticeLines = doc.splitTextToSize(noticeText, 88);
  const blockH = Math.max(noticeLines.length * 4.5 + 18, 36);

  // Box Informações Importantes (esquerda)
  setColor(doc, C_LIGHT, "fill");
  doc.roundedRect(14, bottomY, 100, blockH, 2, 2, "F");
  setColor(doc, C_BLUE);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "bold");
  doc.text("INFORMAÇÕES IMPORTANTES", 18, bottomY + 7);
  setColor(doc, C_BLACK);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "normal");
  noticeLines.forEach((line, li) => doc.text(line, 18, bottomY + 14 + li * 4.5));

  // Box Atendimento (direita)
  setColor(doc, C_NAVY, "fill");
  doc.roundedRect(118, bottomY, 78, blockH, 2, 2, "F");
  setColor(doc, C_GRAY);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "normal");
  doc.text("SEU ATENDIMENTO", 122, bottomY + 7);
  setColor(doc, C_WHITE);
  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.text(settings.broker_name || "Wallerius Seguros", 122, bottomY + 15);
  setColor(doc, [180, 200, 235]);
  doc.setFontSize(8);
  doc.setFont(undefined, "normal");
  doc.text("Consultoria e gestão de riscos", 122, bottomY + 21);
  if (p.salesperson_name) {
    setColor(doc, [160, 190, 220]);
    doc.setFontSize(7.5);
    doc.text(p.salesperson_name, 122, bottomY + 27);
  }
  // Botão "FALE COM SEU CONSULTOR"
  setColor(doc, C_GREEN, "fill");
  doc.roundedRect(122, bottomY + blockH - 12, 70, 8, 2, 2, "F");
  setColor(doc, C_WHITE);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "bold");
  doc.text("FALE COM SEU CONSULTOR", 157, bottomY + blockH - 7, { align: "center" });

  y += blockH + 8;

  // ── RODAPÉ GERADO PELO APP ────────────────────────────────────────────────
  checkBreak(10);
  setColor(doc, C_LIGHT, "fill");
  doc.rect(14, y, 182, 8, "F");
  setColor(doc, C_BLUE);
  doc.setFontSize(8);
  doc.setFont(undefined, "bold");
  doc.text(`COTAÇÃO GERADA PELO WALLERIUS APP EM ${generatedAt.toUpperCase()}`, 105, y + 5.5, { align: "center" });
  y += 14;

  // ── PÁGINAS COM MÚLTIPLAS OPÇÕES (se houver mais de 1) ───────────────────
  if (activeOptions.length > 1) {
    doc.addPage();
    y = drawPageHeader(doc, segurosLogo, agroLogo, rightLabel, processNum);
    y += 5;
    setColor(doc, C_BLACK);
    doc.setFontSize(16);
    doc.setFont(undefined, "bold");
    doc.text("Comparativo de Opções", 14, y + 6);
    y += 18;

    activeOptions.forEach((opt, oi) => {
      checkBreak(60);
      // Header da opção
      setColor(doc, C_NAVY, "fill");
      doc.roundedRect(14, y, 182, 10, 2, 2, "F");
      setColor(doc, C_WHITE);
      doc.setFontSize(9.5);
      doc.setFont(undefined, "bold");
      doc.text(`OPÇÃO ${oi + 1}  •  ${(opt.insurer || "").toUpperCase()}${opt.recommended ? "  ★ RECOMENDADA" : ""}`, 18, y + 7);
      y += 12;

      // Linha de valores
      setColor(doc, C_LIGHT, "fill");
      doc.roundedRect(14, y, 182, 20, 2, 2, "F");
      const fields3 = [
        { label: "PRÊMIO TOTAL", val: opt.total_premium || "" },
        { label: "FRANQUIA", val: `${opt.deductible || ""} ${opt.deductible_type ? `(${opt.deductible_type})` : ""}`.trim() },
        { label: "PARCELAMENTO", val: (() => { const pf = (opt.payment_forms || [])[0] || {}; return pf.installments_count && pf.installment_value ? `${pf.installments_count}x de ${pf.installment_value}` : pf.method || opt.payment_method || ""; })() },
      ];
      fields3.forEach((f, fi) => {
        const fx = 18 + fi * 60;
        setColor(doc, C_GRAY);
        doc.setFontSize(7);
        doc.setFont(undefined, "normal");
        doc.text(f.label, fx, y + 6);
        setColor(doc, C_NAVY);
        doc.setFontSize(10.5);
        doc.setFont(undefined, "bold");
        doc.text(f.val || "—", fx, y + 14);
      });
      y += 24;

      // Observação comercial
      if (opt.commercial_note) {
        setColor(doc, C_GRAY);
        doc.setFontSize(8);
        doc.setFont(undefined, "normal");
        const ol = doc.splitTextToSize(opt.commercial_note, 174);
        ol.forEach((line) => { checkBreak(5); doc.text(line, 17, y); y += 4.5; });
      }
      y += 8;
    });
  }

  // ── Adicionar rodapés a todas as páginas ─────────────────────────────────
  const totalPages = doc.internal.getNumberOfPages();
  for (let pg = 1; pg <= totalPages; pg++) {
    doc.setPage(pg);
    drawPageFooter(doc, pg, totalPages, processNum, presentationId);
  }

  return doc;
}

export function presentationFileName(presentation, quote) {
  const name = (presentation.insured_name || quote?.client_name || "Segurado").replace(/[^\w\s]/g, "").replace(/\s+/g, "_");
  const proc = presentation.process_number || quote?.process_number || "processo";
  return `Proposta_${proc}_${name}_v${presentation.version || 1}.pdf`;
}