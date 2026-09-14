// "Montar com IA": lê os dados da cotação (cliente, ramo, fechamento) e o
// modelo de proposta (PropostaTemplate) do ramo, e monta a apresentação
// comercial automaticamente via LLM. A IA é instruída a VERIFICAR os dados
// importados do PDF da seguradora contra os dados reais da cotação (fonte
// do sistema), sinalizando divergências e campos faltantes. O resultado é
// aplicado ao form do editor (reutilizando applyParsedToForm).

import { base44 } from "@/api/base44Client";

// Descrição dos campos da entidade QuotePresentation, usada pela IA como
// "fonte da verdade" dos campos que a proposta aceita — evita campos
// inventados e orienta a verificação de completude.
const CAMPOS_DO_SISTEMA = [
  "insured_name (nome/razão do segurado)",
  "insured_document (CPF/CNPJ)",
  "insured_phone, insured_email, insured_address, insured_city, insured_state, insured_cep",
  "branch (ramo), proposal_type (NOV|REN), proposal_number",
  "insurer (seguradora), product (produto), premium_value (prêmio apresentado)",
  "coverage_start, coverage_end (vigência)",
  "document_origin_number, previous_insurer, previous_premium, previous_validity (somente REN)",
  "salesperson_name, salesperson_email, reseller_name",
  "items[] (objetos do seguro: name, brand, model, year, plate, serial_number, location, insured_value, franquia, coverages[] (name, limit, deductible), description)",
  "options[] (uma por seguradora/opção: insurer, product, proposal_number, net_premium, total_premium, iof, deductible, deductible_type, highlights, commercial_note, coverages[], assistances[], clauses[] (title, text, objeto = item referente), payment_forms[])",
  "coverages[] globais, assistances[] globais, clauses[] globais, additional_infos[]",
  "general_notes, technical_notice",
];

const ASSEMBLE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Manchete/título principal da proposta" },
    subtitle: { type: "string", description: "Subtítulo da proposta" },
    insured_name: { type: "string" },
    insured_document: { type: "string" },
    insured_phone: { type: "string" },
    insured_email: { type: "string" },
    insured_address: { type: "string" },
    insured_city: { type: "string" },
    insured_cep: { type: "string" },
    insured_state: { type: "string" },
    branch: { type: "string" },
    proposal_type: { type: "string", enum: ["NOV", "REN"] },
    proposal_number: { type: "string" },
    insurer: { type: "string", description: "Seguradora principal (da cotação/arquivo)" },
    product: { type: "string" },
    premium_value: { type: "string", description: "Prêmio total apresentado (R$)" },
    coverage_start: { type: "string" },
    coverage_end: { type: "string" },
    document_origin_number: { type: "string", description: "Apólice/documento de origem (somente REN)" },
    previous_insurer: { type: "string", description: "Seguradora anterior (somente REN)" },
    previous_premium: { type: "string", description: "Prêmio anterior (somente REN)" },
    previous_validity: { type: "string", description: "Vigência anterior (somente REN)" },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          description: { type: "string" },
          brand: { type: "string" },
          model: { type: "string" },
          year: { type: "string" },
          plate: { type: "string" },
          serial_number: { type: "string" },
          location: { type: "string" },
          insured_value: { type: "string" },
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
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          insurer: { type: "string" },
          product: { type: "string" },
          proposal_number: { type: "string" },
          net_premium: { type: "string" },
          total_premium: { type: "string" },
          iof: { type: "string" },
          deductible: { type: "string" },
          deductible_type: { type: "string" },
          highlights: { type: "string" },
          commercial_note: { type: "string" },
          coverages: {
            type: "array",
            items: {
              type: "object",
              properties: {
                objeto: { type: "string" },
                category: { type: "string" },
                name: { type: "string" },
                limit: { type: "string" },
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
              properties: { title: { type: "string" }, text: { type: "string" }, objeto: { type: "string", description: "Nome do item/objeto ao qual a cláusula se refere (vazio = Geral)" } },
            },
          },
          payment_forms: {
            type: "array",
            items: {
              type: "object",
              properties: {
                method: { type: "string" },
                installments_count: { type: "string" },
                installment_value: { type: "string" },
              },
            },
          },
        },
      },
    },
    coverages: { type: "array", description: "Coberturas globais", items: { type: "object" } },
    assistances: { type: "array", description: "Assistências globais", items: { type: "object" } },
    clauses: { type: "array", description: "Cláusulas globais", items: { type: "object" } },
    additional_infos: { type: "array", items: { type: "object" } },
    general_notes: { type: "string" },
    technical_notice: { type: "string" },
    verificacao: {
      type: "object",
      description: "Resultado da verificação da IA sobre os dados montados",
      properties: {
        divergencias: {
          type: "array",
          description: "Conflitos entre PDF importado e dados da cotação",
          items: {
            type: "object",
            properties: {
              campo: { type: "string" },
              valor_sistema: { type: "string" },
              valor_pdf: { type: "string" },
              observacao: { type: "string" },
            },
          },
        },
        campos_faltantes: {
          type: "array",
          description: "Campos relevantes que não puderam ser preenchidos",
          items: { type: "string" },
        },
        resumo: { type: "string", description: "Resumo curto da verificação" },
      },
    },
  },
};

const PROMPT = `Você é um especialista em propostas comerciais de seguro (corretora Wallerius).
Monte uma apresentação comercial completa a partir do CONTEXTO fornecido, VERIFICANDO os dados antes de devolvê-los.

FONTES E PRIORIDADE:
- "cotacao" = dados cadastrais do sistema (cliente, ramo, seguradora base, vendedor, revenda, fechamento). É a FONTE ADMINISTRATIVA — use-a para insured_name, insured_document, branch, salesperson_name, reseller_name, vigência (coverage_start/end) e demais dados do cliente.
- "pdf_seguradora_importado" = dados técnicos extraídos do PDF da seguradora (prêmios, coberturas, franquias, objetos). É a FONTE TÉCNICA — use-a para options (prêmios, coberturas) e items. PRIORIZE estes valores sobre o modelo.
- "modelo_padrao" = ESTRUTURA comercial do ramo (coberturas, assistências, cláusulas, formas de pagamento). Use como esqueleto quando o PDF não trouxer.

VERIFICAÇÃO (obrigatória):
- Para cada campo preenchido, confirme que o valor bate entre as fontes. Se o PDF e a cotação divergirem (ex.: nome do segurado, ramo, prêmio), registre em "verificacao.divergencias" com valor_sistema x valor_pdf e observação, e adote o valor da cotação (sistema) como verdade administrativa.
- Liste em "verificacao.campos_faltantes" os campos relevantes que não puderam ser preenchidos por nenhuma fonte (ex.: insured_document, coverage_end quando não houver).
- Em "verificacao.resumo", um relato curto do estado da proposta.
- Se "pdf_seguradora_importado" for null, monte pelo modelo + cotação e sinalize em "campos_faltantes" os dados técnicos inexistentes.

REGRAS DE PREENCHIMENTO:
- Use SOMENTE os campos da lista CAMPOS_DO_SISTEMA. Não invente campos extras.
- "proposal_type": NOV (novo) ou REN (renovação). Se REN, preencha document_origin_number, previous_insurer, previous_premium, previous_validity quando disponíveis.
- Em "options", crie uma entrada por opção/precificação existente; se só houver uma, mantenha só uma.
- Em "items", mapeie os objetos do seguro a partir do PDF importado ou do modelo.
- VALOR DO EQUIPAMENTO: em seguros de EQUIPAMENTOS (agrícolas, máquinas, pivôs, implementos), o valor do equipamento (item.insured_value) É o valor da COBERTURA BÁSICA. Use o limite/valor da cobertura "Cobertura Básica"/"COBERTURA BÁSICA" da respectiva opção/item (vincule cada item à sua cobertura básica quando houver múltiplos).
- ANEXO 2 — MATRIZ DE COBERTURAS E FRANQUIAS POR ITEM (EQUIPAMENTOS): quando o "pdf_seguradora_importado" trouxER coberturas por item (matriz do ANEXO 2, com linhas = itens e colunas = cobertura/limite/P.O.S/franquia), preserve TODAS as entradas por item em "items[].coverages" — uma entrada por coluna de cobertura de cada item, com:
    - name = "Cobertura Básica", "Danos Elétricos", "Quebra de Vidros", "RC Maquinária", "Despesas com Salvamento", "Furto Simples"
    - limit = valor R$ da coluna do item
    - deductible = "P.O.S <pos>% · Franquia <franquia R$>" (ou "Não tem" quando vazia)
  NÃO resuma em coberturas globais e NÃO deixe "CONFORME ANEXO 2". Em "items[]", insured_value = valor da BÁSICA do item e franquia = "P.O.S <pos>% · Franquia <franquia R$>" da BÁSICA.
- CLÁUSULAS ADICIONAIS: inclua em "options[].clauses" toda cláusula adicional presente no PDF/modelo. Em "objeto", informe o NOME do item ao qual a cláusula se refere (deixe "" quando for geral/aplicável a todos). Toda cláusula adicional deve referenciar o item quando aplicável.
- Gere "title" e "subtitle" comerciais curtos e atrativos.
- Valores monetários como string "R$ 1.234,56". Datas como "DD/MM/AAAA".
- Não invente dados que não existam em nenhuma fonte — use "" ou []. Mas NÃO replique valores divergentes do PDF sobre o sistema sem registrar a divergência.
- Devolva SOMENTE o JSON conforme o schema.

CAMPOS_DO_SISTEMA:
${CAMPOS_DO_SISTEMA.map((c) => `- ${c}`).join("\n")}

CONTEXTO:`;

// Extrai do Quote os campos relevantes para a proposta (fonte do sistema)
function extractQuoteContext(quote) {
  const closing = quote.closing || {};
  return {
    type: quote.type,
    process_number: quote.process_number,
    client_name: quote.client_name,
    client_cpf_cnpj: quote.client_cpf_cnpj,
    insurer: quote.insurer,
    salesperson_name: quote.salesperson_name,
    salesperson_email: quote.salesperson_email,
    reseller_name: quote.reseller_name,
    operator_name: quote.operator_name,
    insured_email: quote.insured_email,
    insured_phone: quote.insured_phone,
    effectuated_at: quote.effectuated_at,
    closing: {
      address: closing.address,
      city: closing.city,
      cep: closing.cep,
      coverage_start: closing.coverage_start || quote.closing_coverage_start,
      coverage_end: closing.coverage_end,
      total_premium: quote.total_premium,
      net_premium: quote.net_premium,
      payment_method: quote.payment_method,
      installments_count: quote.installments_count,
    },
  };
}

export async function assemblePresentationWithAi(quote, currentForm) {
  let template = null;
  try {
    const list = await base44.entities.PropostaTemplate.filter({ ramo: quote.type }, "-updated_date", 5);
    template = (list && list[0]) || null;
  } catch (e) { /* modelo opcional */ }

  // Dados já preenchidos no form — tipicamente vindos do PDF da seguradora
  // importado (prêmios, coberturas técnicas, objetos). A IA usa esses dados
  // como base técnica, verificando-os contra os dados da cotação.
  let dadosImportados = null;
  if (currentForm) {
    dadosImportados = {
      insured_name: currentForm.insured_name,
      insured_document: currentForm.insured_document,
      insured_phone: currentForm.insured_phone,
      insured_email: currentForm.insured_email,
      insured_address: currentForm.insured_address,
      insured_city: currentForm.insured_city,
      insured_cep: currentForm.insured_cep,
      branch: currentForm.branch,
      proposal_type: currentForm.proposal_type,
      proposal_number: currentForm.proposal_number,
      coverage_start: currentForm.coverage_start,
      coverage_end: currentForm.coverage_end,
      insurer: currentForm.insurer,
      product: currentForm.product,
      items: currentForm.items,
      options: currentForm.options,
      coverages: currentForm.coverages,
    };
    const hasContent = (dadosImportados.options || []).length > 0 ||
      (dadosImportados.items || []).length > 0 ||
      (dadosImportados.coverages || []).length > 0;
    if (!hasContent) dadosImportados = null;
  }

  const ctx = {
    cotacao: extractQuoteContext(quote),
    modelo_padrao: template ? {
      name: template.name,
      items: template.items,
      options: template.options,
      coverages: template.coverages,
      assistances: template.assistances,
      clauses: template.clauses,
      general_notes: template.general_notes,
      technical_notice: template.technical_notice,
    } : null,
    pdf_seguradora_importado: dadosImportados,
  };

  const data = await base44.integrations.Core.InvokeLLM({
    prompt: `${PROMPT}\n${JSON.stringify(ctx)}`,
    response_json_schema: ASSEMBLE_SCHEMA,
    // Modelo robusto para preservar matrizes longas por item (ex.: ANEXO 2 de
    // equipamentos — 21 itens × 6 coberturas) sem truncar na passagem.
    model: "gemini_3_1_pro",
  });

  return data || {};
}

// Normaliza a saída para aplicar ao form: separa a verificação (exibida ao
// usuário) do restante (aplicado aos campos).
export function splitAssemblyResult(parsed) {
  if (!parsed) return { form: {}, verificacao: null };
  const { verificacao, ...form } = parsed;
  return { form, verificacao: verificacao || null };
}