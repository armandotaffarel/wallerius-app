import { jsPDF } from "jspdf";
import { loadImageAsDataUrl } from "./exportQuotePdf";

// ── Logos ────────────────────────────────────────────────────────────────────
const AGRO_LOGO_URL    = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/a8cccdb53_image-removebg-preview.png";
const SEGUROS_LOGO_URL = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/b9ba8cd95_download1.png";

// ── Cores institucionais ──────────────────────────────────────────────────────
const C_NAVY   = [18, 40, 80];
const C_BLUE   = [18, 104, 243];
const C_GREEN  = [22, 160, 93];
const C_LIGHT  = [235, 241, 253];
const C_GRAY   = [110, 112, 133];
const C_WHITE  = [255, 255, 255];
const C_BLACK  = [20, 24, 40];
const C_BORDER = [220, 225, 235];

export const DEFAULT_TECHNICAL_NOTICE =
  "Esta proposta é uma simulação e está sujeita à análise de risco, inspeção, validação cadastral e às condições gerais da seguradora. Os valores poderão ser alterados até a efetiva transmissão e aceitação do risco.";

// ── Utilitários ───────────────────────────────────────────────────────────────
const fmtDate = (d) => {
  if (!d) return "";
  const s = String(d);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, dd] = s.split("T")[0].split("-");
    return `${dd}/${m}/${y}`;
  }
  return s;
};

const fmtCurrency = (v) => {
  if (!v && v !== 0) return "";
  return `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Parser de valores BRL (string "9.000,00" | "9000.00" | number) → number
const parseNum = (v) => {
  if (v == null || v === "") return 0;
  if (typeof v === "number") return v;
  let s = String(v).replace(/[^\d,.-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
};

const visible = (item) => item.show_in_pdf !== false && item.show_in_proposal !== false;
const optionShown = (o) => o && o.show_in_proposal !== false;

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
function drawPageFooter(doc, pageNum, totalPages, processNumber) {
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
  return y + 10;
}

// String com fallback "—" e contagem de linhas para layout dinâmico
const strVal = (v) => (v === undefined || v === null || v === "") ? "—" : String(v);
const lineCount = (doc, v, w) => doc.splitTextToSize(strVal(v), w).length;

// Linha label / valor
function infoRow(doc, label, value, x, y, width = 80) {
  setColor(doc, C_GRAY);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "normal");
  doc.text(label.toUpperCase(), x, y);
  const hasVal = value || value === 0 || value === "0";
  setColor(doc, C_BLACK);
  doc.setFontSize(9);
  doc.setFont(undefined, "bold");
  const lines = doc.splitTextToSize(String(hasVal ? value : "—"), width);
  doc.text(lines, x, y + 4.5);
  return y + 4.5 + lines.length * 4.5;
}

// Badge REN/NOVO
function tipoBadge(doc, tipo, x, y) {
  const label = (tipo || "").toString().toUpperCase();
  if (!label) return;
  const isRen = label === "REN" || label.includes("RENOV");
  const rgb = isRen ? C_BLUE : C_GREEN;
  setColor(doc, rgb, "fill");
  doc.roundedRect(x, y, isRen ? 14 : 18, 6, 1.5, 1.5, "F");
  setColor(doc, C_WHITE);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "bold");
  doc.text(isRen ? "REN" : "NOVO", x + (isRen ? 7 : 9), y + 4.2, { align: "center" });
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
  const generatedAt = new Date().toLocaleDateString("pt-BR");
  const rightLabel = `PROPOSTA DE SEGURO  •  Gerada em ${generatedAt}`;
  const tipo = p.proposal_type || p.insurance_type || "";
  const isRen = String(tipo).toUpperCase() === "REN" || String(tipo).toUpperCase().includes("RENOV");

  let y = drawPageHeader(doc, segurosLogo, agroLogo, rightLabel, processNum);

  const checkBreak = (needed = 12) => {
    if (y + needed > 278) {
      doc.addPage();
      y = drawPageHeader(doc, segurosLogo, agroLogo, rightLabel, processNum);
    }
  };

  // ── Título da proposta (limpo, sem valores financeiros) ──────────────────
  y += 2;
  checkBreak(20);
  setColor(doc, C_NAVY, "fill");
  doc.roundedRect(14, y, 182, 16, 3, 3, "F");
  setColor(doc, C_WHITE);
  doc.setFontSize(15);
  doc.setFont(undefined, "bold");
  doc.text("Proposta de Seguro", 18, y + 10.5);
  const subTxt = [p.branch, p.insurance_type].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" • ");
  if (subTxt) {
    setColor(doc, [180, 200, 235]);
    doc.setFontSize(8.5);
    doc.setFont(undefined, "normal");
    doc.text(subTxt, 188, y + 10.5, { align: "right" });
  }
  y += 22;

  // ══════════════ 2. DADOS DO CLIENTE (altura dinâmica — cresce com o conteúdo) ══════════════
  y = sectionTitle(doc, "Dados do Cliente", y);
  const endereco = [
    p.insured_address,
    [p.insured_city, p.insured_state].filter(Boolean).join("/"),
  ].filter(Boolean).join(", ");
  const clientCols = [
    { label: "Nome / Razão Social", value: p.insured_name, x: 18, w: 84 },
    { label: "CPF / CNPJ", value: p.insured_document, x: 108, w: 80 },
    { label: "Telefone", value: p.insured_phone, x: 18, w: 84 },
    { label: "E-mail", value: p.insured_email, x: 108, w: 80 },
    { label: "Endereço", value: endereco, x: 18, w: 84 },
    { label: "CEP", value: p.insured_cep, x: 108, w: 80 },
  ];
  // mede a altura necessária (o campo cresce/diminui conforme o texto quebrado)
  const PAD_TOP = 6, VAL_OFF = 4.5, LINE_H = 4.5, PAIR_GAP = 3, PAD_BOT = 4;
  doc.setFontSize(9);
  doc.setFont(undefined, "bold");
  const rowHeights = [];
  for (let i = 0; i < clientCols.length; i += 2) {
    const a = clientCols[i], b = clientCols[i + 1];
    const n = Math.max(
      lineCount(doc, a.value, a.w),
      lineCount(doc, b ? b.value : "—", b ? b.w : 80),
      1
    );
    rowHeights.push(VAL_OFF + n * LINE_H + PAIR_GAP);
  }
  const blockH = PAD_TOP + rowHeights.reduce((s, h) => s + h, 0) + PAD_BOT - PAIR_GAP;
  checkBreak(blockH + 4);
  setColor(doc, C_BORDER, "draw");
  doc.roundedRect(14, y, 182, blockH, 2, 2, "S");
  let cy = y + PAD_TOP;
  for (let i = 0; i < clientCols.length; i += 2) {
    const a = clientCols[i], b = clientCols[i + 1];
    const n = Math.max(
      lineCount(doc, a.value, a.w),
      lineCount(doc, b ? b.value : "—", b ? b.w : 80),
      1
    );
    // rótulos
    setColor(doc, C_GRAY);
    doc.setFontSize(7.5);
    doc.setFont(undefined, "normal");
    doc.text(a.label.toUpperCase(), a.x, cy);
    if (b) doc.text(b.label.toUpperCase(), b.x, cy);
    // valores quebram conforme a largura da coluna (campo ajustável)
    setColor(doc, C_BLACK);
    doc.setFontSize(9);
    doc.setFont(undefined, "bold");
    doc.text(doc.splitTextToSize(strVal(a.value), a.w), a.x, cy + VAL_OFF);
    if (b) doc.text(doc.splitTextToSize(strVal(b.value), b.w), b.x, cy + VAL_OFF);
    cy += VAL_OFF + n * LINE_H + PAIR_GAP;
  }
  y += blockH + 4;

  // ══════════════ 3. INFORMAÇÕES DA PROPOSTA ══════════════
  y = sectionTitle(doc, "Informações da Proposta", y);
  checkBreak(28);
  setColor(doc, C_BORDER, "draw");
  doc.roundedRect(14, y - 1, 182, 28, 2, 2, "S");
  let iy = y + 8;
  setColor(doc, C_GRAY);
  doc.setFontSize(7.5);
  doc.setFont(undefined, "normal");
  doc.text("TIPO", 18, iy - 3);
  tipoBadge(doc, tipo, 18, iy);
  infoRow(doc, "Ramo", p.branch || p.insurance_type || "", 108, iy - 3, 80);
  iy += 14;
  const vig = [fmtDate(p.coverage_start), fmtDate(p.coverage_end)].filter(Boolean).join("  até  ") || fmtDate(p.validity_date);
  infoRow(doc, "Vigência", vig, 18, iy, 84);
  infoRow(doc, "Criado em", fmtDate(p.presentation_date || p.created_date), 108, iy, 80);
  y += 30;

  // ══════════════ 4. DOCUMENTO DE ORIGEM (somente REN) ══════════════
  if (isRen) {
    y = sectionTitle(doc, "Documento de Origem", y);
    checkBreak(24);
    setColor(doc, C_BORDER, "draw");
    doc.roundedRect(14, y - 1, 182, 22, 2, 2, "S");
    let dy = y + 6;
    infoRow(doc, "Número", p.document_origin_number, 18, dy, 84);
    infoRow(doc, "Vigência Anterior", fmtDate(p.previous_validity), 108, dy, 80);
    dy += 12;
    infoRow(doc, "Seguradora Anterior", p.previous_insurer, 18, dy, 84);
    const pa = parseNum(p.previous_premium);
    infoRow(doc, "Prêmio Anterior", pa ? fmtCurrency(pa) : "", 108, dy, 80);
    y += 24;
  }

  // ══════════════ 5. ITENS SEGURADOS (múltiplos e dinâmicos) ══════════════
  const items = (p.items || []).filter(
    (it) => it && (it.name || it.type || it.description || it.plate || it.brand || it.model || it.serial_number || it.label)
  );
  if (items.length) {
    y = sectionTitle(doc, "Itens Segurados", y);
    items.forEach((it, idx) => {
      checkBreak(34);
      // Cabeçalho do item
      setColor(doc, C_LIGHT, "fill");
      doc.roundedRect(14, y, 182, 9, 2, 2, "F");
      setColor(doc, C_BLUE, "fill");
      doc.rect(14, y, 3, 9, "F");
      setColor(doc, C_NAVY);
      doc.setFontSize(10);
      doc.setFont(undefined, "bold");
      doc.text(`Item ${idx + 1}  •  ${it.name || it.type || it.label || "Item"}`, 20, y + 6);
      y += 12;

      // Descrição / Identificação
      const descParts = [
        it.description,
        it.label && it.value ? `${it.label}: ${it.value}` : "",
        [it.brand, it.model, it.year].filter(Boolean).join(" "),
        it.plate ? `Placa: ${it.plate}` : "",
        it.serial_number ? `Série: ${it.serial_number}` : "",
        it.location ? `Local: ${it.location}` : "",
        it.insured_value ? `Valor: ${it.insured_value}` : "",
      ].filter(Boolean).join("   |   ");
      checkBreak(16);
      y = infoRow(doc, "Descrição / Identificação", descParts || "—", 18, y, 168);
      y += 5;

      // Franquia deste item
      checkBreak(8);
      y = infoRow(doc, "Franquia", it.franquia || "—", 18, y, 168);
      y += 6;

      // Sub-tabela de coberturas do item
      const covs = (it.coverages || []).filter((c) => c && c.name);
      if (covs.length) {
        checkBreak(12);
        setColor(doc, C_NAVY, "fill");
        doc.rect(14, y, 182, 8, "F");
        setColor(doc, C_WHITE);
        doc.setFontSize(8);
        doc.setFont(undefined, "bold");
        const itemCovHasDed = covs.some((c) => c.deductible);
        doc.text("COBERTURA", 17, y + 5.5);
        doc.text("LIMITE / VALOR", 100, y + 5.5);
        doc.text(itemCovHasDed ? "FRANQUIA" : "DESCRIÇÃO", 150, y + 5.5);
        y += 8;
        covs.forEach((c, ci) => {
          const nameLines = doc.splitTextToSize(c.name || "-", 80);
          const limLines  = doc.splitTextToSize(c.limit || "-", 46);
          const dedLines  = doc.splitTextToSize(c.deductible || c.description || "-", 44);
          const rowH = Math.max(nameLines.length, limLines.length, dedLines.length) * 5 + 6;
          checkBreak(rowH + 2);
          const rowBg = ci % 2 === 0 ? [255, 255, 255] : [248, 250, 253];
          setColor(doc, rowBg, "fill");
          doc.rect(14, y, 182, rowH, "F");
          setColor(doc, C_BORDER, "draw");
          doc.rect(14, y, 182, rowH, "S");
          setColor(doc, C_BLACK);
          doc.setFontSize(8.5);
          doc.setFont(undefined, "normal");
          doc.text(nameLines, 17, y + 6);
          doc.text(limLines, 100, y + 6);
          doc.text(dedLines, 150, y + 6);
          y += rowH;
          });
          y += 8;
      }
      y += 4;
    });
  }

  // ══════════════ 6. OPÇÕES DE COTAÇÃO ══════════════
  const options = (p.options || []).filter(optionShown);
  if (options.length) {
    y = sectionTitle(doc, "Opções de Cotação", y);
    options.forEach((opt, oi) => {
      checkBreak(30);
      // cabeçalho da opção
      setColor(doc, C_LIGHT, "fill");
      doc.roundedRect(14, y, 182, 10, 2, 2, "F");
      setColor(doc, C_BLUE, "fill");
      doc.rect(14, y, 3, 10, "F");
      setColor(doc, C_NAVY);
      doc.setFontSize(10);
      doc.setFont(undefined, "bold");
      doc.text(`Opção ${oi + 1}  •  ${(opt.insurer || "").toUpperCase()}${opt.recommended ? "  ★ Recomendada" : ""}`, 20, y + 6.5);
      y += 13;
      // card
      checkBreak(22);
      setColor(doc, C_BORDER, "draw");
      doc.roundedRect(14, y - 2, 182, 24, 2, 2, "S");
      let oy = y + 3;
      infoRow(doc, "Seguradora", opt.insurer, 18, oy, 84);
      infoRow(doc, "Produto", opt.product, 108, oy, 80);
      oy += 11;
      infoRow(doc, "Prêmio Total", opt.total_premium || "—", 18, oy, 84);
      infoRow(doc, "Prêmio Líquido", opt.net_premium || "—", 108, oy, 80);
      oy += 11;
      infoRow(doc, "IOF", opt.iof || "—", 18, oy, 84);
      y += 26;

      // ── Coberturas agrupadas por Objeto do Seguro (objeto em cima, coberturas embaixo) ──
      const covs = (opt.coverages || []).filter((c) => c && c.name);
      if (covs.length) {
        const groups = {};
        covs.forEach((c) => {
          const key = (c.objeto || "").trim() || "Geral";
          (groups[key] = groups[key] || []).push(c);
        });
        const order = ["Geral"].concat(Object.keys(groups).filter((k) => k !== "Geral"));
        order.forEach((gname) => {
          const arr = groups[gname];
          if (!arr || !arr.length) return;
          checkBreak(18);
          // cabeçalho do objeto (em cima)
          setColor(doc, C_LIGHT, "fill");
          doc.roundedRect(14, y, 182, 8, 2, 2, "F");
          setColor(doc, C_BLUE, "fill");
          doc.rect(14, y, 3, 8, "F");
          setColor(doc, C_NAVY);
          doc.setFontSize(9);
          doc.setFont(undefined, "bold");
          doc.text(gname.toUpperCase(), 20, y + 5.5);
          y += 8;
          // sub-tabela de coberturas (abaixo)
          setColor(doc, C_NAVY, "fill");
          doc.rect(14, y, 182, 7, "F");
          setColor(doc, C_WHITE);
          doc.setFontSize(7.5);
          doc.setFont(undefined, "bold");
          doc.text("COBERTURA", 17, y + 5);
          doc.text("LIMITE / CONDIÇÃO", 100, y + 5);
          doc.text("FRANQUIA", 150, y + 5);
          y += 7;
          arr.forEach((c, ci) => {
            const nameLines = doc.splitTextToSize(c.name || "—", 80);
            const limLines  = doc.splitTextToSize(c.limit || "—", 46);
            const dedLines  = doc.splitTextToSize(c.deductible || "—", 44);
            const rowH = Math.max(nameLines.length, limLines.length, dedLines.length) * 4.5 + 5;
            checkBreak(rowH + 2);
            const rowBg = ci % 2 === 0 ? [255, 255, 255] : [248, 250, 253];
            setColor(doc, rowBg, "fill");
            doc.rect(14, y, 182, rowH, "F");
            setColor(doc, C_BORDER, "draw");
            doc.rect(14, y, 182, rowH, "S");
            setColor(doc, C_BLACK);
            doc.setFontSize(8);
            doc.setFont(undefined, "normal");
            doc.text(nameLines, 17, y + 5.5);
            doc.text(limLines, 100, y + 5.5);
            doc.text(dedLines, 150, y + 5.5);
            y += rowH;
          });
          y += 7;
        });
        y += 5;
      }

      // ── Cláusulas Adicionais (com referência ao item) ──
      const optClauses = (opt.clauses || []).filter((cl) => cl && (cl.title || cl.text));
      if (optClauses.length) {
        checkBreak(20);
        y = sectionTitle(doc, "Cláusulas Adicionais", y);
        y += 1;
        optClauses.forEach((cl) => {
          const itemRef = (cl.objeto || "").trim();
          const titleStr = cl.title || "Cláusula";
          const bodyStr = (cl.text || "").trim();

          // Título reserva espaço para a pílula do item à direita
          const titleLines = doc.splitTextToSize(titleStr, itemRef ? 148 : 172);
          // Corpo: só se existir e for diferente do título (evita repetição feia)
          const bodyLines = bodyStr && bodyStr !== titleStr
            ? doc.splitTextToSize(bodyStr, 168) : [];
          const headerH = titleLines.length * 4.4 + 4;
          const bodyH = bodyLines.length ? bodyLines.length * 4.2 + 2.5 : 0;
          const cardH = headerH + bodyH + 2;
          checkBreak(cardH + 5);

          // Card com borda sutil e cantos arredondados
          setColor(doc, C_WHITE, "fill");
          doc.roundedRect(14, y, 182, cardH, 2.5, 2.5, "F");
          doc.setLineWidth(0.2);
          setColor(doc, C_BORDER, "draw");
          doc.roundedRect(14, y, 182, cardH, 2.5, 2.5, "S");
          // Barra lateral azul de destaque
          setColor(doc, C_BLUE, "fill");
          doc.roundedRect(15, y + 2, 1.8, cardH - 4, 0.9, 0.9, "F");

          // Título da cláusula
          setColor(doc, C_NAVY);
          doc.setFontSize(9);
          doc.setFont(undefined, "bold");
          let ty = y + 6;
          titleLines.forEach((ln, i) => {
            doc.text(ln, 22, ty);
            if (i < titleLines.length - 1) ty += 4.4;
          });

          // Pílula "item referente" no canto direito do cabeçalho
          if (itemRef) {
            const badgeText = itemRef.toUpperCase();
            doc.setFontSize(6.8);
            doc.setFont(undefined, "bold");
            const badgeW = Math.min(doc.getTextWidth(badgeText) + 8, 40);
            const bx = 190 - badgeW;
            setColor(doc, C_LIGHT, "fill");
            doc.roundedRect(bx, y + 2.5, badgeW, 5.5, 2.75, 2.75, "F");
            setColor(doc, C_BLUE);
            doc.text(badgeText, bx + 4, y + 6.2);
          }

          // Corpo do texto (quando diferente do título)
          if (bodyLines.length) {
            setColor(doc, C_GRAY);
            doc.setFontSize(8.5);
            doc.setFont(undefined, "normal");
            let byy = y + headerH + 5;
            bodyLines.forEach((ln) => {
              doc.text(ln, 22, byy);
              byy += 4.2;
            });
          }
          y += cardH + 5;
        });
        y += 2;
      }
    });
  }

  // ══════════════ 7. RESUMO FINANCEIRO (todos os valores aqui) ══════════════
  const soma = (arr, key) => arr.reduce((s, o) => s + parseNum(o[key]), 0);
  const liquidoTotal = soma(options, "net_premium");
  const iofTotal = soma(options, "iof");
  const totalTotal = soma(options, "total_premium") || (liquidoTotal + iofTotal);
  const pago = options.find((o) => o.recommended) || options[0] || {};

  checkBreak(46);
  y += 2;
  setColor(doc, C_NAVY, "fill");
  doc.roundedRect(14, y, 182, 10, 2, 2, "F");
  setColor(doc, C_WHITE);
  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.text("RESUMO FINANCEIRO", 18, y + 6.5);
  y += 14;

  const finRow = (label, value) => {
    checkBreak(9);
    setColor(doc, [248, 250, 253], "fill");
    doc.roundedRect(14, y, 182, 8, 1.5, 1.5, "F");
    setColor(doc, C_GRAY);
    doc.setFontSize(8);
    doc.setFont(undefined, "normal");
    doc.text(label.toUpperCase(), 18, y + 5.5);
    setColor(doc, C_NAVY);
    doc.setFontSize(10);
    doc.setFont(undefined, "bold");
    doc.text(value || "—", 188, y + 5.5, { align: "right" });
    y += 10;
  };

  finRow("Prêmio Líquido Total", fmtCurrency(liquidoTotal));
  finRow("IOF", fmtCurrency(iofTotal));
  finRow("Prêmio Total", fmtCurrency(totalTotal));

  // Parcelamento — quadro limpo das formas de pagamento da opção recomendada / 1ª exibida
  const payRows = [];
  if (Array.isArray(pago.payment_forms) && pago.payment_forms.length) {
    pago.payment_forms.forEach((pf) => {
      if (pf && (pf.method || pf.installments_count)) {
        payRows.push({ method: pf.method || "—", count: pf.installments_count || "—", value: pf.installment_value || "" });
      }
    });
  } else if (pago.payment_method || pago.installments_count) {
    payRows.push({ method: pago.payment_method || "—", count: pago.installments_count || "—", value: pago.installment_value || "" });
  }
  if (payRows.length) {
    checkBreak(22);
    setColor(doc, C_GRAY);
    doc.setFontSize(8);
    doc.setFont(undefined, "bold");
    doc.text("PARCELAMENTO", 18, y + 4);
    y += 8;
    // cabeçalho da sub-tabela
    setColor(doc, C_NAVY, "fill");
    doc.rect(14, y, 182, 8, "F");
    setColor(doc, C_WHITE);
    doc.setFontSize(8);
    doc.setFont(undefined, "bold");
    doc.text("FORMA DE PAGAMENTO", 17, y + 5.5);
    doc.text("Nº PARCELAS", 132, y + 5.5);
    doc.text("VALOR DA PARCELA", 164, y + 5.5);
    y += 8;
    payRows.forEach((r, ri) => {
      const methodLines = doc.splitTextToSize(String(r.method || "—"), 112);
      const countStr = r.count && String(r.count) !== "—" ? `${parseNum(r.count)}x` : "—";
      const valueLines = doc.splitTextToSize(String(r.value || "—"), 30);
      const rowH = Math.max(methodLines.length, valueLines.length) * 5 + 4;
      checkBreak(rowH + 2);
      const rowBg = ri % 2 === 0 ? [255, 255, 255] : [248, 250, 253];
      setColor(doc, rowBg, "fill");
      doc.rect(14, y, 182, rowH, "F");
      setColor(doc, C_BORDER, "draw");
      doc.rect(14, y, 182, rowH, "S");
      setColor(doc, C_BLACK);
      doc.setFontSize(8.5);
      doc.setFont(undefined, "normal");
      doc.text(methodLines, 17, y + 5);
      doc.text(countStr, 132, y + 5);
      doc.text(valueLines, 164, y + 5);
      y += rowH;
    });
    y += 5;
  }

  // Franquia (texto descritivo dos itens, se aplicável)
  const franquias = (p.items || []).map((it) => it.franquia).filter(Boolean);
  if (franquias.length) {
    finRow("Franquia", franquias.join("   |   "));
  }
  y += 4;

  // ══════════════ 8. PREPOSTOS ══════════════
  const prepostos = (p.prepostos || []).filter((pr) => pr && pr.nome);
  if (prepostos.length) {
    y = sectionTitle(doc, "Prepostos", y);
    prepostos.forEach((pr) => {
      checkBreak(10);
      if (pr.is_principal) {
        setColor(doc, C_LIGHT, "fill");
        doc.roundedRect(14, y, 182, 7, 2, 2, "F");
        setColor(doc, C_GREEN, "fill");
        doc.rect(14, y, 3, 7, "F");
      } else {
        setColor(doc, C_BORDER, "draw");
        doc.roundedRect(14, y, 182, 7, 2, 2, "S");
      }
      setColor(doc, C_NAVY);
      doc.setFontSize(9);
      doc.setFont(undefined, "bold");
      doc.text(`${pr.is_principal ? "★ " : ""}${pr.nome}`, 20, y + 5);
      setColor(doc, C_GRAY);
      doc.setFontSize(8);
      doc.setFont(undefined, "normal");
      doc.text(pr.is_principal ? "Principal" : "", 188, y + 5, { align: "right" });
      y += 9;
    });
    y += 2;
  }

  // ══════════════ 9. OBSERVAÇÕES / NOTAS TÉCNICAS ══════════════
  if (p.general_notes) {
    y = sectionTitle(doc, "Observações", y);
    checkBreak(12);
    setColor(doc, C_BLACK);
    doc.setFontSize(8.5);
    doc.setFont(undefined, "normal");
    const nl = doc.splitTextToSize(p.general_notes, 174);
    nl.forEach((line) => { checkBreak(5); doc.text(line, 18, y); y += 4.5; });
    y += 4;
  }

  const notice = p.technical_notice || settings.technical_notice || DEFAULT_TECHNICAL_NOTICE;
  if (notice) {
    y = sectionTitle(doc, "Notas Técnicas", y);
    const tl = doc.splitTextToSize(notice, 176);
    checkBreak(tl.length * 4.2 + 10);
    setColor(doc, C_LIGHT, "fill");
    doc.roundedRect(14, y, 182, tl.length * 4.2 + 8, 2, 2, "F");
    setColor(doc, C_BLACK);
    doc.setFontSize(7.5);
    doc.setFont(undefined, "normal");
    tl.forEach((line, li) => doc.text(line, 18, y + 6 + li * 4.2));
    y += tl.length * 4.2 + 12;
  }

  // ── Rodapés em todas as páginas ──────────────────────────────────────────
  const totalPages = doc.internal.getNumberOfPages();
  for (let pg = 1; pg <= totalPages; pg++) {
    doc.setPage(pg);
    drawPageFooter(doc, pg, totalPages, processNum);
  }

  return doc;
}

export function presentationFileName(presentation, quote) {
  const name = (presentation.insured_name || quote?.client_name || "Segurado").replace(/[^\w\s]/g, "").replace(/\s+/g, "_");
  const proc = presentation.process_number || quote?.process_number || "processo";
  return `Proposta_${proc}_${name}_v${presentation.version || 1}.pdf`;
}