// Utilitário de importação de cotação de seguradora a partir de PDF.
// Carrega pdf.js do CDN, extrai o texto, faz o parsing por regex e aplica
// os dados ao form do editor de Apresentação (somente campos vazios).

const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

let pdfJsPromise = null;

function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve();
  if (pdfJsPromise) return pdfJsPromise;
  pdfJsPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = PDFJS_CDN;
    s.onload = () => {
      try {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        resolve();
      } catch (e) {
        reject(e);
      }
    };
    s.onerror = () => reject(new Error("Falha ao carregar pdf.js"));
    document.head.appendChild(s);
  });
  return pdfJsPromise;
}

export async function extractPdfText(file) {
  await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map((item) => item.str);
    fullText += strings.join(" ") + "\n";
  }
  return fullText;
}

export function parseInsurerPdfText(text) {
  const get = (pattern) => {
    const m = text.match(pattern);
    return m ? m[1].trim() : "";
  };

  const result = {
    seguradora: get(/Cota\u00e7\u00e3o de Seguro\s+([A-Z]+)/) || get(/Seguradora:\s*([A-Z\u00c0-\u00dd]+)/) || "",
    cotacao: get(/Cota\u00e7\u00e3o n\u00ba:\s*(\d+)/),
    dataCotacao: get(/Data da Cota\u00e7\u00e3o:\s*(\d{2}\/\d{2}\/\d{4})/),
    vigenciaInicio: "",
    vigenciaFim: "",
    segurado: { nome: "", cpfCnpj: "", tipoPessoa: "" },
    veiculo: { descricao: "", anoModelo: "", chassi: "", uso: "" },
    tipoSeguro: "",
    modalidade: "",
    principalCondutor: { nome: "", dataNascimento: "", sexo: "", estadoCivil: "" },
    cepPernoite: "",
    cidade: "",
    uf: "",
    coberturas: [],
    franquias: [],
    premios: { liquido: "", encargos: "", iof: "", total: "" },
    formasPagamento: [],
  };

  const vigMatch = text.match(/Vig\u00eancia:.*?dia\s*(\d{2}\/\d{2}\/\d{4})\s*at\u00e9.*?dia\s*(\d{2}\/\d{2}\/\d{4})/);
  if (vigMatch) { result.vigenciaInicio = vigMatch[1]; result.vigenciaFim = vigMatch[2]; }

  result.segurado.nome = get(/Segurado:\s*([^\n\r]+)/);
  result.segurado.cpfCnpj = get(/CPF\/CNPJ:\s*([\d./-]+)/);
  result.segurado.tipoPessoa = get(/Tipo Pessoa:\s*(\w+)/);

  result.veiculo.descricao = get(/Ve\u00edculo:\s*([^\n\r]+)/);
  result.veiculo.anoModelo = get(/Ano Modelo:\s*(\d+)/);
  result.veiculo.chassi = get(/Chassi:\s*([A-Z0-9]+)/);
  result.veiculo.uso = get(/Uso:\s*([^\n\r]+)/);

  result.tipoSeguro = get(/Tipo de Seguro:\s*([^\n\r]+)/);
  result.modalidade = get(/Modalidade:\s*([^\n\r]+)/);

  result.principalCondutor.nome = get(/Nome do Principal Condutor:\s*([^\n\r]+)/);
  result.principalCondutor.dataNascimento = get(/Data de Nascimento Condutor:\s*(\d{2}\/\d{2}\/\d{4})/);
  result.principalCondutor.sexo = get(/Sexo do Condutor:\s*([^\n\r]+)/);
  result.principalCondutor.estadoCivil = get(/Estado Civil do Condutor:\s*([^\n\r]+)/);

  result.cepPernoite = get(/CEP de pernoite[^:]*:\s*([\d-]+)/);
  result.cidade = get(/Cidade:\s*([^\n\r]+)/);
  result.uf = get(/UF:\s*(\w{2})/);

  const cobMatch = text.match(/Coberturas\s+Lim[\s\S]*?(?=Franquia|$)/);
  if (cobMatch) {
    const lines = cobMatch[0].split("\n");
    for (const line of lines) {
      const t = line.trim();
      if (!t || t.startsWith("Coberturas")) continue;
      const m1 = t.match(/^(.+?)\s{2,}([\d.%\w\u00c0-\u00ff\s]+?)\s{2,}([\d.,]+)$/i);
      if (m1) { result.coberturas.push({ nome: m1[1].trim(), limite: m1[2].trim(), premio: m1[3].trim() }); continue; }
      const m2 = t.match(/^(.+?)\s+GRATUITA$/i);
      if (m2) { result.coberturas.push({ nome: m2[1].trim(), limite: "GRATUITA", premio: "0,00" }); continue; }
      const m3 = t.match(/^(.+?)\s+CONTRATADA\s+([\d.,]+)$/i);
      if (m3) { result.coberturas.push({ nome: m3[1].trim(), limite: "CONTRATADA", premio: m3[2].trim() }); continue; }
    }
  }

  const franqMatch = text.match(/Franquia\(s\)\s+Valor[\s\S]*?(?=Pr\u00eamios|Formas de Pagamento|$)/);
  if (franqMatch) {
    const lines = franqMatch[0].split("\n");
    for (const line of lines) {
      const t = line.trim();
      if (!t || t.startsWith("Franquia")) continue;
      const m = t.match(/^(.+?)\s+([\d.,]+)$/);
      if (m) result.franquias.push({ nome: m[1].trim(), valor: m[2].trim() });
    }
  }

  const premMatch = text.match(/Pr\u00eamio L\u00edquido\s+Encargos\s+IOF\s+Pr\u00eamio Total\s*\n?\s*([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)/);
  if (premMatch) {
    result.premios.liquido = premMatch[1];
    result.premios.encargos = premMatch[2];
    result.premios.iof = premMatch[3];
    result.premios.total = premMatch[4];
  }

  const payMatch = text.match(/Formas de Pagamento[\s\S]*?(?=Informa\u00e7\u00f5es|CP\d|$)/);
  if (payMatch) {
    const payText = payMatch[0];
    const re = /(\d+)x\s+(Sem Juros|Com Juros)\s+R\$\s*([\d.,]+)\s+R\$\s*([\d.,]+)/g;
    const all = [];
    let pm;
    while ((pm = re.exec(payText)) !== null) {
      all.push({ parcelas: parseInt(pm[1]), juros: pm[2], valorParcela: pm[3], valorTotal: pm[4] });
    }
    const methods = ["Boleto", "Débito em Conta", "Débito c/ 1° em Boleto", "Cartão de Crédito"];
    all.forEach((m, i) => {
      const idx = Math.min(Math.floor(i / 10), 3);
      const method = methods[idx];
      let existing = result.formasPagamento.find((f) => f.forma === method);
      if (!existing) { existing = { forma: method, parcelas: [] }; result.formasPagamento.push(existing); }
      existing.parcelas.push(m);
    });
  }

  return result;
}

const isEmpty = (v) => v === undefined || v === null || String(v).trim() === "";

// Aplica os dados parseados ao form, preenchendo SOMENTE campos vazios.
// Para listas (objetos, coberturas, formas de pagamento), pergunta antes de substituir.
export function applyParsedToForm(parsed, currentForm, setForm) {
  const prev = currentForm || {};
  let filled = 0;
  const next = { ...prev };

  const setScalar = (key, value) => {
    if (value && isEmpty(prev[key])) { next[key] = String(value).trim(); filled++; }
  };

  setScalar("insured_name", parsed.segurado?.nome);
  setScalar("insured_document", parsed.segurado?.cpfCnpj);
  setScalar("insurer", parsed.seguradora);
  setScalar("insurance_type", parsed.tipoSeguro);
  setScalar("branch", parsed.modalidade);
  setScalar("premium_value", parsed.premios?.total);

  const coberturas = Array.isArray(parsed.coberturas) ? parsed.coberturas : [];
  const prevItems = Array.isArray(prev.items) ? prev.items : [];

  if (coberturas.length) {
    const newItems = coberturas.map((c) => ({
      name: c.nome || "",
      description: c.limite ? `Limite: ${c.limite}` : "",
    }));
    if (!prevItems.length) {
      next.items = newItems;
      filled += newItems.length;
    } else if (typeof window !== "undefined" && window.confirm("Substituir os objetos do seguro atuais pelas coberturas importadas do PDF?")) {
      next.items = newItems;
      filled += newItems.length;
    }
  }

  const opts = Array.isArray(prev.options) && prev.options.length
    ? prev.options.map((o) => ({ ...o }))
    : [];
  const ensureFirst = () => {
    if (!opts.length) {
      opts.push({ name: "Opção Importada", coverages: [], assistances: [], clauses: [], payment_forms: [] });
    }
  };

  const premios = parsed.premios || {};
  const franquias = Array.isArray(parsed.franquias) ? parsed.franquias : [];
  const formasPagamento = Array.isArray(parsed.formasPagamento) ? parsed.formasPagamento : [];

  if (premios.total || premios.liquido || coberturas.length || franquias.length || formasPagamento.length) {
    ensureFirst();
    const o0 = opts[0];

    if (premios.liquido && isEmpty(o0.net_premium)) { o0.net_premium = premios.liquido; filled++; }
    if (premios.total && isEmpty(o0.total_premium)) { o0.total_premium = premios.total; filled++; }
    if (premios.iof && isEmpty(o0.iof)) { o0.iof = premios.iof; filled++; }

    const franq = franquias.map((f) => `${f.nome}: R$ ${f.valor}`).join("; ");
    if (franq && isEmpty(o0.deductible)) { o0.deductible = franq; filled++; }

    if (coberturas.length) {
      const covs = coberturas.map((c) => ({
        name: c.nome || "",
        limit: c.limite || "",
        notes: c.premio && c.premio !== "0,00" ? `Prêmio: R$ ${c.premio}` : "",
      }));
      if (!o0.coverages || !o0.coverages.length) {
        o0.coverages = covs;
        filled += covs.length;
      } else if (typeof window !== "undefined" && window.confirm("Substituir as coberturas atuais da Opção 1 pelas importadas do PDF?")) {
        o0.coverages = covs;
        filled += covs.length;
      }
    }

    const fp = formasPagamento.flatMap((forma) =>
      (forma.parcelas || []).map((p) => ({
        method: forma.forma,
        installments_count: String(p.parcelas),
        installment_value: `R$ ${p.valorParcela}`,
      }))
    );
    if (fp.length) {
      if (!o0.payment_forms || !o0.payment_forms.length) {
        o0.payment_forms = fp;
        filled += fp.length;
      } else if (typeof window !== "undefined" && window.confirm("Substituir as formas de pagamento atuais da Opção 1 pelas importadas do PDF?")) {
        o0.payment_forms = fp;
        filled += fp.length;
      }
    }

    next.options = opts;
  }

  setForm(next);
  return { count: filled };
}