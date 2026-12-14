import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import {
  normalizeWhatsAppPhone,
  sendWhatsAppTemplate,
  formatBRL,
  formatDateBR,
} from '../../shared/whatsapp.ts';

const DEFAULT_TEMPLATE = 'wallerius_notificacao';
const DEFAULT_LANGUAGE = 'pt_BR';
const MAX_TARGETS = 6;

const lower = (v) => String(v || '').trim().toLowerCase();

// Resolve os telefones dos envolvidos no processo/apólice e envia o modelo
// aprovado no WhatsApp. Chamada pelas automações de fechamento e de apólice.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // Chamada por automação (roda como o criador, um admin) ou pelo Master.
    const user = await base44.auth.me().catch((e) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['master', 'admin'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    let token = '';
    let phoneNumberId = '';
    let template = DEFAULT_TEMPLATE;
    try {
      token = secrets.get('WHATSAPP_ACCESS_TOKEN') || '';
      phoneNumberId = secrets.get('WHATSAPP_PHONE_NUMBER_ID') || '';
      template = secrets.get('WHATSAPP_TEMPLATE_NAME') || DEFAULT_TEMPLATE;
    } catch (_) {
      // credenciais ainda não cadastradas — tratado abaixo
    }
    if (!token || !phoneNumberId) {
      return Response.json({
        error: 'WhatsApp não configurado',
        detail: 'Cadastre WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID e WHATSAPP_TEMPLATE_NAME nas credenciais do app.',
      }, { status: 400 });
    }

    const payload = await req.json().catch(() => ({}));
    const kind = String(payload?.kind || 'custom');
    const svc = base44.asServiceRole;

    let record = null;
    if (kind === 'quote' || kind === 'policy') {
      if (!payload?.id) return Response.json({ error: 'id é obrigatório' }, { status: 400 });
      record = kind === 'quote'
        ? await svc.entities.Quote.get(payload.id).catch((e) => (e?.status === 404 ? null : Promise.reject(e)))
        : await svc.entities.Policy.get(payload.id).catch((e) => (e?.status === 404 ? null : Promise.reject(e)));
      if (!record) return Response.json({ error: 'Registro não encontrado' }, { status: 404 });
    }

    // Apólices importadas em lote chegam sem autor: não geram aviso,
    // evitando disparo em massa em importações.
    if (kind === 'policy' && !record.created_by_id) {
      return Response.json({ success: true, sent: [], skipped: ['apólice importada (sem autor)'] });
    }

    // ---- destinatários ----
    const emails = new Set();
    if (record) {
      ['salesperson_email', 'preposto_email', 'preposto1_vendedor_email', 'preposto2_vendedor_email']
        .forEach((f) => { if (record[f]) emails.add(lower(record[f])); });
    }
    (payload?.emails || []).forEach((e) => { const v = lower(e?.email ?? e); if (v) emails.add(v); });

    const emailList = [...emails];
    const [users, prepostos] = await Promise.all([
      emailList.length ? svc.entities.User.filter({ email: { $in: emailList } }).catch(() => []) : [],
      emailList.length ? svc.entities.Preposto.filter({ email: { $in: emailList } }).catch(() => []) : [],
    ]);

    const phoneByEmail = new Map();
    (Array.isArray(users) ? users : []).forEach((u) => {
      if (u?.email && u?.phone) phoneByEmail.set(lower(u.email), u.phone);
    });
    (Array.isArray(prepostos) ? prepostos : []).forEach((p) => {
      if (p?.email && p?.telefone && !phoneByEmail.get(lower(p.email))) {
        phoneByEmail.set(lower(p.email), p.telefone);
      }
    });

    const targets = new Map();
    const addPhone = (raw, name) => {
      const phone = normalizeWhatsAppPhone(raw);
      if (phone && !targets.has(phone)) targets.set(phone, name || '');
    };

    emailList.forEach((email) => addPhone(phoneByEmail.get(email), email));

    // Revenda: telefone cadastrado + usuários da revenda.
    if (record?.reseller_id) {
      const reseller = await svc.entities.Reseller.get(record.reseller_id).catch(() => null);
      addPhone(reseller?.phone, reseller?.name || 'Revenda');
      const resellerUsers = await svc.entities.User.filter({ reseller_id: record.reseller_id }).catch(() => []);
      (Array.isArray(resellerUsers) ? resellerUsers : [])
        .filter((u) => ['admin_revenda', 'revenda'].includes(u.role))
        .forEach((u) => addPhone(u.phone, u.nickname || u.display_name || u.full_name || u.email));
    }

    (payload?.phones || []).forEach((p) => addPhone(p?.phone ?? p, p?.name));

    // ---- texto da mensagem ----
    let title = String(payload?.title || '').trim();
    let detail = String(payload?.detail || '').trim();

    if (!title && record) {
      title = kind === 'quote'
        ? `Fechamento registrado — proc. ${record.process_number || ''}`.trim()
        : `Apólice ${record.policy_number || ''} emitida`.trim();
    }

    if (!detail && record) {
      const cliente = record.client_name || 'Cliente';
      const ramo = kind === 'quote' ? (record.closed_type || record.type) : record.insurance_line;
      const seguradora = kind === 'quote' ? (record.closed_insurer || record.insurer) : record.insurer;
      const premio = kind === 'quote'
        ? formatBRL(record.closing?.net_premium || record.net_premium || record.total_premium || record.premium_estimate)
        : formatBRL(record.premium || record.net_premium);
      const inicio = formatDateBR(kind === 'quote' ? record.closing_coverage_start : record.start_date);
      const fim = formatDateBR(kind === 'quote' ? record.closing?.coverage_end : record.end_date);
      const vendedor = record.salesperson_name || '';

      detail = [
        cliente,
        ramo,
        seguradora,
        premio ? `Prêmio ${premio}` : '',
        inicio ? `Vigência ${inicio}${fim ? ` a ${fim}` : ''}` : '',
        vendedor ? `Vendedor ${vendedor}` : '',
      ].filter(Boolean).join(' · ');
    }

    const entries = [...targets.entries()].slice(0, MAX_TARGETS);
    if (!entries.length) {
      return Response.json({
        success: true,
        sent: [],
        skipped: ['nenhum telefone cadastrado para os destinatários do processo'],
      });
    }

    const results = await Promise.allSettled(entries.map(([phone, name]) => sendWhatsAppTemplate({
      token,
      phoneNumberId,
      template,
      language: DEFAULT_LANGUAGE,
      to: phone,
      name,
      title,
      detail,
    })));

    const sent = [];
    const failed = [];
    results.forEach((r, i) => {
      const [phone, name] = entries[i];
      if (r.status === 'fulfilled' && r.value.ok) {
        sent.push({ phone, name, messageId: r.value.messageId });
      } else {
        failed.push({
          phone,
          name,
          error: r.status === 'fulfilled' ? r.value.error : String(r.reason?.message || r.reason),
        });
      }
    });

    return Response.json({ success: failed.length === 0, kind, title, sent, failed });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}