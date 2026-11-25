import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Destinatário ÚNICO e fixo deste envio de validação do formato do aviso de fechamento.
// O endereço não vem do payload: nenhuma chamada consegue redirecionar este e-mail.
const ALLOWED_RECIPIENT = 'mateusalvessalles@gmail.com';
const APP_URL = 'https://walleriusseguros.app';

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Datas "YYYY-MM-DD" tratadas como locais (evita deslocamento de fuso).
const parseDay = (v) => {
  if (!v) return null;
  const s = String(v).slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};
const fmtDay = (d) => (d ? d.toLocaleDateString('pt-BR') : '—');

// Vigência do fechamento: início informado (ou data do fechamento) e 12 meses.
function buildVigencia(q) {
  const start = parseDay(q.closing?.coverage_start || q.closing_coverage_start || q.effectuated_at);
  const end = parseDay(q.closing?.coverage_end) || (start ? new Date(start.getFullYear() + 1, start.getMonth(), start.getDate() - 1) : null);
  return `${fmtDay(start)} a ${fmtDay(end)}`;
}

function buildInstallments(q) {
  const count = Number(q.installments_count || 0);
  const total = Number(q.total_premium || 0);
  const method = q.payment_method ? ` · ${q.payment_method}` : '';
  if (!count) return `${brl(total)}${method}`;
  return `${count}x de ${brl(total / count)}${method}`;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Somente Master/Admin do escritório disparam o envio de validação.
    const user = await base44.auth.me().catch((e) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'master' && user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const { process_number, quote_id } = payload || {};
    if (!process_number && !quote_id) {
      return Response.json({ error: 'Informe process_number ou quote_id' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const first = (r) => (Array.isArray(r) ? r : (r?.items || []))[0];
    const q = quote_id
      ? await svc.entities.Quote.get(quote_id)
      : first(await svc.entities.Quote.filter({ process_number }, '-created_date', 1));
    if (!q) return Response.json({ error: 'Processo não encontrado' }, { status: 404 });

    const rate = q.commission_rate_worked;
    const net = Number(q.net_premium || 0);
    const commissionValue = Number(q.worked_commission || 0);
    const commissionCalc = (rate != null && net)
      ? `${brl(net)} × ${rate}% = ${brl(commissionValue)}`
      : brl(commissionValue);

    const variables = {
      process_number: q.process_number || '—',
      client_name: q.client_name || '—',
      insurer: q.closed_insurer || q.insurer || '—',
      ramo: q.closed_type || q.type || '—',
      vigencia: buildVigencia(q),
      premium_total: brl(q.total_premium),
      premium_net: brl(q.net_premium),
      commission_rate: rate != null ? `${rate}%` : '—',
      commission_value: brl(commissionValue),
      commission_calc: commissionCalc,
      installments: buildInstallments(q),
      app_url: `${APP_URL}/quote-process?id=${q.id}`,
    };

    const res = await svc.integrations.Core.SendEmail({
      to: ALLOWED_RECIPIENT,
      template_name: 'FechamentoCard',
      variables,
      category: 'transactional',
    });

    if (res?.success === false) {
      return Response.json({ sent_to: [ALLOWED_RECIPIENT], accepted: false, reason: res.reason || res.message || 'envio recusado', process_number: q.process_number }, { status: 502 });
    }

    console.log(`[card fechamento ${q.process_number}] enviado somente para ${ALLOWED_RECIPIENT}`);
    return Response.json({ sent_to: [ALLOWED_RECIPIENT], accepted: true, process_number: q.process_number, preview: variables });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});