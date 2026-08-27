import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Job diário de lembrete por e-mail das Renovações Empresariais.
// Percorre todos os processos de renovação (Renovation) com:
//   - status_geral = 'ativo'
//   - reminder_date = data de hoje (Brasília)
//   - reminder_email preenchido
//   - reminder_sent_at vazio (ainda não enviado)
// Para cada match envia um e-mail ao responsável com o assunto:
//   LEMBRETE - RENOVAÇÃO EMPRESARIAL (CLIENTE, SEGURADORA, VIGÊNCIA, DIAS RESTANTES)
// e marca reminder_sent_at para evitar reenvio nos dias seguintes.
// Pode ser invocada manualmente (Master) ou pela automação via args.secret.

const AUTOMATION_SECRET = "qa_renovation_reminder_5f3a9c1b7e8d2a4c6b0f1a2e9d7c8b4a";

// Data local (Brasília) no formato YYYY-MM-DD.
function todayBrasilia() {
  const now = new Date();
  const brasilia = new Date(now.getTime() - 3 * 3600 * 1000); // UTC-3
  return brasilia.toISOString().slice(0, 10);
}

function fmtBR(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.slice(0, 10).split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

function daysBetween(today, due) {
  if (!due) return null;
  const a = new Date(today + 'T00:00:00');
  const b = new Date(due.slice(0, 10) + 'T00:00:00');
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
  return Math.round((b.getTime() - a.getTime()) / (24 * 3600 * 1000));
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));
    const isAutomated = payload?.args?.secret && payload.args.secret === AUTOMATION_SECRET;

    let user;
    if (!isAutomated) {
      user = await base44.auth.me();
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      if (user.role !== 'master') {
        return Response.json({ error: 'Acesso restrito a Master.' }, { status: 403 });
      }
    } else {
      user = { email: 'sistema@automacao', nickname: 'Sistema (automático)' };
    }

    const svc = base44.asServiceRole;
    const today = todayBrasilia();

    const renovations = await svc.entities.Renovation.list('-created_date', 3000);
    const due = renovations.filter((r) =>
      r.status_geral === 'ativo' &&
      r.reminder_date &&
      r.reminder_date.slice(0, 10) <= today &&
      r.reminder_email &&
      !r.reminder_sent_at
    );

    const sent = [];
    const failed = [];
    for (const r of due) {
      const days = daysBetween(today, r.due_date);
      const client = (r.client_name || '—').toUpperCase();
      const insurerT = (r.insurer || '—').toUpperCase();
      const vigencia = fmtBR(r.due_date);
      const diasTxt = days === null ? '—' : String(days);
      const subject = `LEMBRETE - RENOVAÇÃO EMPRESARIAL (${client}, ${insurerT}, ${vigencia}, ${diasTxt})`;
      const body =
        `Olá,\n\n` +
        `Este é um lembrete automático do processo de renovação empresarial abaixo:\n\n` +
        `• Processo: ${r.process_number || '—'}\n` +
        `• Cliente: ${r.client_name || '—'}\n` +
        `• Seguradora: ${r.insurer || '—'}\n` +
        `• Ramo: ${r.insurance_line || '—'}\n` +
        `• Vencimento da apólice: ${vigencia}\n` +
        `• Dias restantes: ${diasTxt}\n` +
        `• Etapa: ${r.etapa || '—'}\n` +
        (r.next_action ? `• Próxima ação: ${r.next_action}\n` : '') +
        (r.attachment_name ? `• Anexo: ${r.attachment_name}\n` : '') +
        (r.notes ? `\nObservações:\n${r.notes}\n` : '') +
        `\nAcesse o sistema para acompanhar este processo.\n\n` +
        `— Wallerius App · Renovações Empresariais`;

      try {
        await base44.integrations.Core.SendEmail({
          to: r.reminder_email,
          subject,
          body,
        });
        await svc.entities.Renovation.update(r.id, { reminder_sent_at: nowISO() });
        sent.push(r.process_number);
      } catch (e) {
        // Falha pontual de envio: não marca como enviado para tentar novamente depois.
        failed.push({ process_number: r.process_number, error: e?.message || 'erro de envio' });
      }
    }

    return Response.json({
      success: true,
      date: today,
      candidates: due.length,
      sent_count: sent.length,
      sent,
      failed_count: failed.length,
      failed,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

function nowISO() {
  return new Date().toISOString();
}