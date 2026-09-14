// Utilitário de importação de cotação de seguradora a partir de PDF.
// Usa o LLM da plataforma (InvokeLLM com visão) para extrair os dados
// estruturados de qualquer leiaute de cotação e aplicá-los ao form do
// editor de Apresentação (somente campos vazios; listas pedem confirmação).

import { base44 } from "@/api/base44Client";

const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    insured_name: { type: "string", description: "Nome/Razão Social do segurado" },
    insured_document: { type: "string", description: "CPF/CNPJ do segurado" },
    insured_phone: { type: "string" },
    insured_email: { type: "string" },
    insured_address: { type: "string", description: "Endereço completo do segurado" },
    insured_city: { type: "string" },
    insured_cep: { type: "string" },
    insured_state: { type: "string", description: "UF (sigla 2 letras)" },
    branch: { type: "string", description: "Ramo de seguro (ex: AUTOMÓVEL, MULTIRISCO RURAL)" },
    proposal_type: { type: "string", enum: ["NOV", "REN"], description: "NOV=Novo, REN=Renovação" },
    proposal_number: { type: "string", description: "Nº da proposta/cotação na seguradora" },
    coverage_start: { type: "string", description: "Início da vigência (DD/MM/AAAA)" },
    coverage_end: { type: "string", description: "Fim da vigência (DD/MM/AAAA)" },
    previous_insurer: { type: "string", description: "Seguradora anterior (se renovação)" },
    previous_premium: { type: "string", description: "Prêmio anterior (se renovação)" },
    document_origin_number: { type: "string", description: "Nº da apólice/documento de origem (se renovação)" },
    items: {
      type: "array",
      description: "Objetos do seguro (veículos, equipamentos, imóveis, etc.)",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Nome/identificação do objeto" },
          description: { type: "string" },
          brand: { type: "string" },
          model: { type: "string" },
          year: { type: "string" },
          plate: { type: "string" },
          serial_number: { type: "string", description: "Chassi/Nº de série" },
          location: { type: "string" },
          insured_value: { type: "string", description: "Valor segurado (R$)" },
          franquia: { type: "string" },
          coverages: {
            type: "array",
            description: "Coberturas deste item (matriz por item do ANEXO 2 em equipamentos)",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                limit: { type: "string" },
                deductible: { type: "string", description: "Franquia (P.O.S + valor)" },
                description: { type: "string" },
              },
            },
          },
        },
      },
    },
    options: {
      type: "array",
      description: "Opções comerciais apresentadas pela seguradora",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Nome da opção (ex: Opção 1 — HDI)" },
          insurer: { type: "string" },
          product: { type: "string" },
          proposal_number: { type: "string" },
          net_premium: { type: "string", description: "Prêmio líquido (R$)" },
          total_premium: { type: "string", description: "Prêmio total (R$)" },
          iof: { type: "string", description: "IOF (R$)" },
          deductible: { type: "string", description: "Franquia principal (R$ ou texto)" },
          deductible_type: { type: "string" },
          highlights: { type: "string", description: "Destaques separados por vírgula" },
          commercial_note: { type: "string" },
          coverages: {
            type: "array",
            items: {
              type: "object",
              properties: {
                objeto: { type: "string", description: "Nome do objeto vinculado (vazio=Geral)" },
                category: { type: "string" },
                name: { type: "string" },
                limit: { type: "string", description: "Limite/condição (R$ ou %)" },
                deductible: { type: "string" },
                notes: { type: "string" },
              },
            },
          },
          assistances: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                limit: { type: "string" },
                uses: { type: "string" },
                description: { type: "string" },
              },
            },
          },
          clauses: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                text: { type: "string" },
                objeto: { type: "string", description: "Nome do item/objeto do seguro ao qual a cláusula se refere (vazio = Geral)" },
              },
            },
          },
          payment_forms: {
            type: "array",
            items: {
              type: "object",
              properties: {
                method: { type: "string", description: "Boleto, Cartão, Débito, etc." },
                installments_count: { type: "string", description: "Nº de parcelas" },
                installment_value: { type: "string", description: "Valor da parcela (R$)" },
              },
            },
          },
        },
      },
    },
    general_notes: { type: "string" },
    technical_notice: { type: "string" },
  },
};

const EXTRACTION_PROMPT = `Você é um extrator de dados de cotações de seguro.
Analise o PDF anexo (cotação/proposta de seguradora) e devolva UM objeto JSON estruturado com os dados da cotação.

Regras:
- Preencha apenas os campos que aparecerem claramente no documento; deixe os demais como string vazia ("") ou array vazio ([]).
- Valores monetários como string no formato brasileiro (ex: "R$ 1.234,56" ou "1.234,56").
- Datas como "DD/MM/AAAA".
- Em "options", crie uma entrada para cada opção/precificação apresentada. Se houver somente uma cotação, crie uma única opção com name "Opção 1".
- Em "coverages", liste todas as coberturas com nome e limite/condição; vincule ao "objeto" quando houver múltiplos bens.
- Em "payment_forms", liste as formas de pagamento (parcelamento) com método, parcelas e valor da parcela.
- Não invente dados; se o campo não existir, use "" ou [].
- "branch" deve ser o ramo do seguro (ex: AUTOMÓVEL, MULTIRISCO RURAL, EQUIPAMENTOS AGRÍCOLAS, PATRIMONIAL).
- VALOR DO EQUIPAMENTO: em seguros de EQUIPAMENTOS (agrícolas, máquinas, pivôs, implementos), o valor do equipamento (item.insured_value) É o valor da COBERTURA BÁSICA. Preencha insured_value de cada item com o limite/valor da cobertura denominada "Cobertura Básica" / "COBERTURA BÁSICA" da respectiva opção/item.
- CLÁUSULAS ADICIONAIS: inclua em "options[].clauses" toda cláusula adicional/benefício do PDF. Em "objeto", informe o NOME do item ao qual a cláusula se refere (deixe "" quando for geral/aplicável a todos).
- ANEXO 2 — MATRIZ DE COBERTURAS E FRANQUIAS POR ITEM (EQUIPAMENTOS): em cotações de equipamentos existe um ANEXO (frequentemente "ANEXO 2") com uma tabela cujas linhas são os ITENS e cujas colunas são, para cada cobertura, o LIMITE (R$), o P.O.S (%) e a FRANQUIA (R$). Você DEVE extrair TODAS as linhas (todos os itens) dessa tabela — não resuma, não pegue só a primeira, não deixe "CONFORME ANEXO 2".
  Para CADA item, preencha "items[].coverages" com uma entrada por coluna de cobertura do ANEXO 2:
    - name = nome da cobertura ("Cobertura Básica", "Danos Elétricos", "Quebra de Vidros", "RC Maquinária", "Despesas com Salvamento", "Furto Simples")
    - limit = valor R$ daquela coluna para o item (ex.: "R$ 395.000,00"); para Furto Simples use o valor da coluna FURTO SIMPLES
    - deductible = combine P.O.S e FRANQUIA no formato "P.O.S <pos>% · Franquia <franquia R$>" (ex.: "P.O.S 10% · Franquia R$ 6.000,00"); quando a franquia estiver vazia use "Não tem"
  Além disso, em "items[]": insured_value = valor da coluna BÁSICA do item; franquia = "P.O.S <pos>% · Franquia <franquia R$>" da coluna BÁSICA.
  NÃO resuma em poucas coberturas globais — preencha items[].coverages de TODOS os itens.`;

// Verifica se o resultado da extração tem conteúdo útil (não é tudo vazio).
function hasUsefulData(data) {
  if (!data || typeof data !== "object") return false;
  const opts = Array.isArray(data.options) ? data.options : [];
  const items = Array.isArray(data.items) ? data.items : [];
  const hasOptContent = opts.some((o) => o.insurer || o.total_premium || o.net_premium || (o.coverages || []).length);
  const hasItem = items.length > 0;
  const hasScalar = !!(data.insured_name || data.branch || data.proposal_number || data.insurer);
  return hasOptContent || hasItem || hasScalar;
}

export async function importInsurerPdfFile(file) {
  const { file_url } = await base44.integrations.Core.UploadFile({ file });

  // 1) Tenta o modelo robusto em visão/tabelas longas (matrizes de equipamentos).
  // 2) Se falhar/retornar vazio, cai para o modelo automático (padrão).
  // 3) Se ainda assim vier vazio (PDF scaneado/imagem que os modelos de visão
  //    não leem), usa o ExtractDataFromUploadedFile — ferramenta dedicada da
  //    plataforma para extração de PDF (OCR + texto estruturado).
  const tryExtract = async (model) =>
    base44.integrations.Core.InvokeLLM({
      prompt: EXTRACTION_PROMPT,
      file_urls: [file_url],
      response_json_schema: EXTRACTION_SCHEMA,
      model,
    });

  try {
    const data = await tryExtract("gemini_3_1_pro");
    if (hasUsefulData(data)) return data;
  } catch (err) {
    console.warn("[importInsurerPdf] gemini_3_1_pro falhou, tentando modelo automático:", err);
  }

  try {
    const data = await tryExtract(undefined);
    if (hasUsefulData(data)) return data;
  } catch (err) {
    console.warn("[importInsurerPdf] modelo automático falhou:", err);
  }

  // Fallback dedicado: extração de PDF com OCR (ExtractDataFromUploadedFile)
  try {
    const extracted = await base44.integrations.Core.ExtractDataFromUploadedFile({
      file_url,
      json_schema: EXTRACTION_SCHEMA,
    });
    if (extracted?.status === "success" && extracted.output) {
      const out = Array.isArray(extracted.output) ? extracted.output[0] : extracted.output;
      if (hasUsefulData(out)) return out;
    }
  } catch (err) {
    console.warn("[importInsurerPdf] ExtractDataFromUploadedFile falhou:", err);
  }

  // Último recurso: transcrever o PDF para texto (sem schema, a IA descreve o
  // documento livremente) e então extrair os dados estruturados dessa
  // transcrição. Funciona quando o modelo lê o PDF mas não consegue estruturar
  // diretamente com o schema complexo.
  try {
    const transcription = await base44.integrations.Core.InvokeLLM({
      prompt:
        "Transcreva TODOS os dados desta cotação de seguro em texto estruturado, preservando valores, coberturas, franquias, formas de pagamento e vigências. Seja fiel ao documento, não invente nada.",
      file_urls: [file_url],
      model: "gemini_3_1_pro",
    });
    const text = typeof transcription === "string" ? transcription : JSON.stringify(transcription);
    if (text && text.length > 40) {
      const data = await base44.integrations.Core.InvokeLLM({
        prompt: `${EXTRACTION_PROMPT}\n\n--- TRANSCRIÇÃO DA COTAÇÃO ---\n${text}`,
        response_json_schema: EXTRACTION_SCHEMA,
        model: "gemini_3_1_pro",
      });
      if (hasUsefulData(data)) return data;
    }
  } catch (err) {
    console.warn("[importInsurerPdf] transcrição+extração falhou:", err);
  }

  // Se nada funcionou, retorna vazio (o chamador mostra o toast de diagnóstico)
  return {};
}

const isEmpty = (v) => v === undefined || v === null || String(v).trim() === "";

// Aplica os dados extraídos ao form. Por padrão preenche SOMENTE campos vazios
// (modo importação de PDF). Com opts.overwrite=true (modo "Montar com IA"),
// sobrescreve os campos preenchidos pelo montagem, priorizando os dados do LLM.
export function applyParsedToForm(parsed, currentForm, setForm, opts = {}) {
  const overwrite = !!(opts && opts.overwrite);
  const prev = currentForm || {};
  const next = { ...prev };
  let filled = 0;

  const setScalar = (key, value) => {
    if (!value || isEmpty(value)) return;
    const v = String(value).trim();
    if (overwrite || isEmpty(prev[key])) { next[key] = v; filled++; }
  };

  setScalar("insured_name", parsed.insured_name);
  setScalar("insured_document", parsed.insured_document);
  setScalar("insured_phone", parsed.insured_phone);
  setScalar("insured_email", parsed.insured_email);
  setScalar("insured_address", parsed.insured_address);
  setScalar("insured_city", parsed.insured_city);
  setScalar("insured_cep", parsed.insured_cep);
  setScalar("insured_state", parsed.insured_state);
  setScalar("branch", parsed.branch);
  setScalar("proposal_type", parsed.proposal_type);
  setScalar("proposal_number", parsed.proposal_number);
  setScalar("insurer", parsed.insurer);
  setScalar("product", parsed.product);
  setScalar("premium_value", parsed.premium_value);
  setScalar("coverage_start", parsed.coverage_start);
  setScalar("coverage_end", parsed.coverage_end);
  setScalar("document_origin_number", parsed.document_origin_number);
  setScalar("previous_insurer", parsed.previous_insurer);
  setScalar("previous_premium", parsed.previous_premium);
  setScalar("previous_validity", parsed.previous_validity);
  setScalar("general_notes", parsed.general_notes);
  setScalar("technical_notice", parsed.technical_notice);

  // Itens (objetos do seguro)
  const items = Array.isArray(parsed.items) ? parsed.items.map((it) => ({ ...it })) : [];
  if (items.length) {
    const prevItems = Array.isArray(prev.items) ? prev.items : [];
    if (!prevItems.length) { next.items = items; filled += items.length; }
    else if (overwrite) { next.items = items; filled += items.length; }
    else if (typeof window !== "undefined" && window.confirm("Substituir os objetos do seguro atuais pelos importados do PDF?")) {
      next.items = items; filled += items.length;
    }
  }

  // Opções (cotações)
  const options = Array.isArray(parsed.options) ? parsed.options.map((o) => ({
    name: o.name || "",
    insurer: o.insurer || "",
    product: o.product || "",
    proposal_number: o.proposal_number || "",
    net_premium: o.net_premium || "",
    total_premium: o.total_premium || "",
    iof: o.iof || "",
    deductible: o.deductible || "",
    deductible_type: o.deductible_type || "",
    highlights: o.highlights || "",
    commercial_note: o.commercial_note || "",
    coverages: Array.isArray(o.coverages) ? o.coverages : [],
    assistances: Array.isArray(o.assistances) ? o.assistances : [],
    clauses: Array.isArray(o.clauses) ? o.clauses : [],
    payment_forms: Array.isArray(o.payment_forms) ? o.payment_forms : [],
    show_in_proposal: true,
  })) : [];

  if (options.length) {
    const prevOpts = Array.isArray(prev.options) ? prev.options : [];
    const hasAnyContent = options.some((o) =>
      o.insurer || o.total_premium || o.net_premium || o.coverages.length || o.payment_forms.length
    );
    if (hasAnyContent) {
      if (!prevOpts.length) { next.options = options; filled += options.length; }
      else if (overwrite) { next.options = options; filled += options.length; }
      else if (typeof window !== "undefined" && window.confirm("Substituir as opções atuais pelas importadas do PDF?")) {
        next.options = options; filled += options.length;
      }
    }
  }

  setForm(next);
  return { count: filled };
}