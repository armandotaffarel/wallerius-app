// Utilitários compartilhados do WhatsApp Business (Meta Cloud API).
// Usado pela função whatsappNotify. Nenhum token fica aqui: a função lê as
// credenciais das secrets do app e passa para o envio.

const GRAPH_VERSION = "v21.0";

// Normaliza o telefone para o formato que a API exige (só dígitos, com DDI).
// Brasil: DDD + número (10 ou 11 dígitos) recebe o prefixo 55.
export function normalizeWhatsAppPhone(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  if (digits.length >= 12 && digits.length <= 15) return digits;
  return null;
}

export function formatBRL(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatDateBR(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

// Monta as 3 variáveis do modelo aprovado:
// {{1}} nome do destinatário · {{2}} assunto · {{3}} detalhe
export function buildTemplateBody({ name, title, detail }) {
  return [
    { type: "text", text: String(name || "Olá").slice(0, 60) },
    { type: "text", text: String(title || "Notificação Wallerius").slice(0, 120) },
    { type: "text", text: String(detail || "-").slice(0, 500) },
  ];
}

// Envia um modelo (template) aprovado. Mensagens iniciadas pelo negócio
// precisam de modelo aprovado no Meta Business Manager.
export async function sendWhatsAppTemplate({ token, phoneNumberId, template, language, to, name, title, detail }) {
  const body = {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: template,
      language: { code: language || "pt_BR" },
      components: [{ type: "body", parameters: buildTemplateBody({ name, title, detail }) }],
    },
  };

  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, status: res.status, error: data?.error?.message || `HTTP ${res.status}` };
  }
  return { ok: true, status: res.status, messageId: data?.messages?.[0]?.id || null };
}