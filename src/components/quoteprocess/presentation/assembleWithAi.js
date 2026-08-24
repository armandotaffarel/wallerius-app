// "Montar com IA": lê os dados da cotação (cliente, ramo, fechamento) e o
// modelo de proposta (PropostaTemplate) do ramo, e monta a apresentação
// comercial automaticamente via LLM, no padrão estipulado pelo modelo.
// O resultado é aplicado ao form do editor (reutilizando applyParsedToForm).

import { base44 } from "@/api/base44Client";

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
    coverage_start: { type: "string" },
    coverage_end: { type: "string" },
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
              properties: { title: { type: "string" }, text: { type: "string" } },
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
    general_notes: { type: "string" },
    technical_notice: { type: "string" },
  },
};

const PROMPT = `Você é um especialista em propostas comerciais de seguro (corretora Wallerius).
Monte uma apresentação comercial completa a partir do CONTEXTO fornecido.

Regras:
- Siga ESTRITAMENTE a estrutura do "modelo_padrao" (object.items, options[].coverages/assistances/clauses e payment_forms) — use-o como esqueleto:mantenha as mesmas coberturas, assistências, cláusulas e formas de pagamento, apenas adaptando para os dados da cotação.
- Quando a cotação já trouxer prêmios/forma de pagamento, use esses valores; senão, deixe como "R$ 0,00" ou texto vazio.
- Preencha "items" (objetos do seguro) com base nos dados da cotação/cliente; se a cotação não trouxer objetos, gere a partir do modelo_padrao.
- "branch" = ramo da cotação. "proposal_type": NOV (novo) ou REN (renovação).
- Gere um "title" e "subtitle" comerciais curtos e atrativos para a manchete da proposta.
- Valores monetários como string no formato "R$ 1.234,56". Datas como "DD/MM/AAAA".
- Não invente dados que não existem nem no modelo nem na cotação — preencha com "" ou [].
- Devolva SOMENTE o JSON conforme o schema.

CONTEXTO:`;

export async function assemblePresentationWithAi(quote) {
  let template = null;
  try {
    const list = await base44.entities.PropostaTemplate.filter({ ramo: quote.type }, "-updated_date", 5);
    template = (list && list[0]) || null;
  } catch (e) { /* modelo opcional */ }

  const closing = quote.closing || {};
  const ctx = {
    cotacao: {
      type: quote.type,
      process_number: quote.process_number,
      client_name: quote.client_name,
      client_cpf_cnpj: quote.client_cpf_cnpj,
      salesperson_name: quote.salesperson_name,
      reseller_name: quote.reseller_name,
      insured_email: quote.insured_email,
      insured_phone: quote.insured_phone,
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
    },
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
  };

  const data = await base44.integrations.Core.InvokeLLM({
    prompt: `${PROMPT}\n${JSON.stringify(ctx)}`,
    response_json_schema: ASSEMBLE_SCHEMA,
  });

  return data || {};
}