import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { APP_URL, buildSummary, buildWhatsAppLink, buildCardVariables } from '../../shared/closingCard.ts';

// Shared secret configured on the automation (function_args.secret).
// Blocks direct/unauthenticated calls to this endpoint from outside the automation.
const AUTOMATION_SECRET = "qa_7a9c3e1b5d8f2a4e6c0b3d7f8a1c5e92";

// Envia o e-mail do fechamento e informa se o envio foi aceito.
// O serviço de e-mail não lança erro quando o destinatário está bloqueado (descadastrado, e-mail
// devolvido ou marcado como spam): responde { success: false, reason }. Por isso o retorno é conferido.
// Categoria "transactional": aviso operacional, que continua chegando a quem se descadastrou
// dos e-mails promocionais do app.
async function sendClosingEmail(base44, to, subject, body) {
  try {
    const res = await base44.asServiceRole.integrations.Core.SendEmail({ to, subject, body, category: 'transactional' });
    if (res?.success === false) return { to, ok: false, reason: res.reason || res.message || 'envio recusado' };
    return { to, ok: true };
  } catch (error) {
    return { to, ok: false, reason: error?.message || String(error) };
  }
}

// Envia o card visual do fechamento (formato aprovado) para o Master.
async function sendClosingCardEmail(base44, to, q, waLink) {
  try {
    const res = await base44.asServiceRole.integrations.Core.SendEmail({
      to,
      subject: `Fechamento registrado — ${q.process_number || ''}`,
      template_name: 'FechamentoCard',
      variables: buildCardVariables(q, waLink),
      category: 'transactional',
    });
    if (res?.success === false) return { to, ok: false, reason: res.reason || res.message || 'envio recusado' };
    return { to, ok: true };
  } catch (error) {
    return { to, ok: false, reason: error?.message || String(error) };
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    if (payload?.args?.secret !== AUTOMATION_SECRET) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entityId = payload?.event?.entity_id;
    const entityName = payload?.event?.entity_name;
    if (!entityId || entityName !== 'Quote') {
      return Response.json({ success: true, skipped: true });
    }

    // Re-fetch the real record instead of trusting the payload's entity data.
    const q = await base44.asServiceRole.entities.Quote.get(entityId);
    if (!q || q.status !== 'negocio_efetivado') {
      return Response.json({ success: true, skipped: true });
    }

    // Reseller name (best-effort) para o campo REVENDA.
    let resellerName = null;
    try {
      if (q.reseller_id) {
        const r = await base44.asServiceRole.entities.Reseller.get(q.reseller_id);
        resellerName = r?.name || null;
      }
    } catch (_) { /* ignore */ }

    const summary = buildSummary(q, resellerName);

    // Link de 1 clique (wa.me) SEMPRE gerado, com o resumo do fechamento já preenchido.
    // - Se o telefone do vendedor estiver cadastrado: abre o chat dele direto.
    // - Se não: link sem número, abre o WhatsApp para o Master escolher destinatário
    //   (ele mesmo, o vendedor ou um grupo).
    const waLink = await buildWhatsAppLink(base44, q, resellerName);

    // Best-effort: seed an in-app agent conversation for closing_assistant.
    let conversationId = null;
    try {
      const agents = base44.asServiceRole?.agents;
      if (agents?.createConversation) {
        const conv = await agents.createConversation({
          agent_name: "closing_assistant",
          metadata: {
            quote_id: q.id,
            process_number: q.process_number || "",
            name: `Fechamento ${q.process_number || q.id}`
          }
        });
        conversationId = conv?.id || null;
        if (conv && agents.addMessage) {
          await agents.addMessage(conv, { role: "user", content: summary });
        }
      }
    } catch (_) { /* agents namespace not available on backend — fall back to notification */ }

    // Entrega confiável: notificação no app para TODOS os Masters (assistente em standby — somente masters recebem e veem).
    let notified = 0;
    let emailed = 0;
    const emailResults = []; // resultado do envio de e-mail, por destinatário
    try {
      const masters = await base44.asServiceRole.entities.User.filter({ role: 'master' });
      const title = `Fechamento registrado — ${q.process_number || ''}`;
      const fallbackLink = `/quote-process?id=${q.id}`;
      for (const m of masters) {
        if (!m.email) continue;
        try {
          await base44.asServiceRole.entities.Notification.create({
            user_email: m.email,
            type: 'system',
            title,
            message: summary.slice(0, 600),
            link: waLink || fallbackLink
          });
          notified++;
        } catch (_) { /* per-user failure ignored */ }
        // Envia automaticamente o card do fechamento por e-mail ao Master (canal automático).
        try {
          const sent = await sendClosingCardEmail(base44, m.email, q, waLink);
          emailResults.push(sent);
          if (sent.ok) emailed++;
        } catch (_) { /* falha de e-mail ignorada por usuário */ }
      }
    } catch (_) { /* ignore */ }

    // Envia o resumo por e-mail ao VENDEDOR (e prepostos) envolvidos no fechamento.
    // Versão pública em texto (SEM comissão/dados financeiros) — masters recebem o card completo acima.
    let emailedVendedores = 0;
    try {
      const publicSummary = buildSummary(q, resellerName, false);
      const title = `Fechamento registrado — ${q.process_number || ''}`;
      const fallbackLink = `/quote-process?id=${q.id}`;
      // Coleta e-mails únicos do vendedor principal + prepostos vinculados ao fechamento.
      const vendedorEmails = Array.from(new Set([
        q.salesperson_email,
        q.preposto_email,
        q.preposto1_vendedor_email,
        q.preposto2_vendedor_email,
      ].filter(Boolean)));
      for (const email of vendedorEmails) {
        try {
          const firstName = (q.salesperson_name || email).split(' ')[0];
          const body = `Olá${firstName ? ' ' + firstName : ''}!\n\n${title}\n\n${publicSummary}\n\n` +
            `Abrir no app:\n${APP_URL}${fallbackLink}\n\n— Wallerius Corretora de Seguros`;
          const sent = await sendClosingEmail(base44, email, title, body);
          emailResults.push(sent);
          if (sent.ok) emailedVendedores++;
        } catch (_) { /* falha de e-mail ignorada por vendedor */ }
      }
    } catch (_) { /* ignore */ }

    // Registro no log da função: quem recebeu o e-mail e, para cada falha, o motivo.
    const emailFailures = emailResults.filter((r) => !r.ok);
    console.log(`[fechamento ${q.process_number}] e-mails aceitos: ${emailResults.filter((r) => r.ok).map((r) => r.to).join(', ') || 'nenhum'}`);
    emailFailures.forEach((f) => console.error(`[fechamento ${q.process_number}] e-mail NÃO enviado para ${f.to}: ${f.reason}`));

    return Response.json({ success: true, conversation_id: conversationId, notified_masters: notified, emailed_masters: emailed, emailed_vendedores: emailedVendedores, email_failures: emailFailures, process_number: q.process_number });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});