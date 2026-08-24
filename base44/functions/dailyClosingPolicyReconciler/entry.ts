import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Job diário de conciliação Fechamentos × Apólices.
// Percorre todos os negócios efetivados (Quote.status === 'negocio_efetivado'),
// cruza com as Apólices emitidas (Policy) e detecta divergências:
//  - fechamento sem apólice
//  - prêmio da apólice diferente do prêmio total do fechamento
//  - vendedor/revenda da apólice diferente do fechamento
//  - apólice ativa sem fechamento vinculado (órfã)
// Quando há divergências, cria notificações (Notification) para os Masters —
// aparecem em tempo real no sino assim que o job termina.
// Pode ser invocada manualmente (Master/Admin/Backoffice) ou pela automação via args.secret.

const AUTOMATION_SECRET = "qa_daily_reconciler_7c2a9f1b4e8d3a6c5f0b2a1e9d7c8b4a";

const num = (v) => Number(v || 0);

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));
    const isAutomated = payload?.args?.secret && payload.args.secret === AUTOMATION_SECRET;

    let user;
    if (!isAutomated) {
      user = await base44.auth.me();
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      if (!['master', 'admin', 'backoffice'].includes(user.role)) {
        return Response.json({ error: 'Apenas Masters e operadores (backoffice) podem executar a conciliação.' }, { status: 403 });
      }
    } else {
      user = { email: 'sistema@automacao', nickname: 'Sistema (automático)' };
    }

    const svc = base44.asServiceRole;

    const [quotes, policies] = await Promise.all([
      svc.entities.Quote.list('-updated_date', 3000),
      svc.entities.Policy.list('-created_date', 1500),
    ]);

    const closed = quotes.filter((q) => q.status === 'negocio_efetivado');

    const policyByQuoteId = {};
    const policyByProcess = {};
    for (const p of policies) {
      if (p.quote_id && !policyByQuoteId[p.quote_id]) policyByQuoteId[p.quote_id] = p;
      if (p.process_number && !policyByProcess[p.process_number]) policyByProcess[p.process_number] = p;
    }

    const divergences = [];

    for (const q of closed) {
      const p = policyByQuoteId[q.id] || policyByProcess[q.process_number];
      if (!p) {
        divergences.push({
          kind: 'sem_apolice',
          process_number: q.process_number || '',
          client_name: q.client_name || '',
          quote_id: q.id || '',
          detail: 'Fechamento efetivado sem apólice emitida vinculada',
          link: q.id ? `/quote-process?id=${q.id}` : '',
        });
        continue;
      }
      const premDiff = Math.abs(num(p.premium) - num(q.total_premium));
      if (premDiff > 1) {
        divergences.push({
          kind: 'premio_divergente',
          process_number: q.process_number || '',
          client_name: q.client_name || '',
          quote_id: q.id || '',
          policy_id: p.id || '',
          policy_number: p.policy_number || '',
          detail: `Prêmio apólice R$${num(p.premium).toFixed(2)} × fechamento R$${num(q.total_premium).toFixed(2)}`,
          link: q.id ? `/quote-process?id=${q.id}` : '',
        });
      }
      if ((p.salesperson_email || '') !== (q.salesperson_email || '')) {
        divergences.push({
          kind: 'vendedor_divergente',
          process_number: q.process_number || '',
          client_name: q.client_name || '',
          quote_id: q.id || '',
          policy_id: p.id || '',
          detail: `Vendedor apólice "${p.salesperson_email || '—'}" × fechamento "${q.salesperson_email || '—'}"`,
          link: q.id ? `/quote-process?id=${q.id}` : '',
        });
      }
      if ((p.reseller_id || '') !== (q.reseller_id || '')) {
        divergences.push({
          kind: 'revenda_divergente',
          process_number: q.process_number || '',
          client_name: q.client_name || '',
          quote_id: q.id || '',
          policy_id: p.id || '',
          detail: `Revenda apólice "${p.reseller_id || '—'}" × fechamento "${q.reseller_id || '—'}"`,
          link: q.id ? `/quote-process?id=${q.id}` : '',
        });
      }
    }

    // Apólices ativas sem fechamento vinculado (órfãs)
    const closedIds = new Set(closed.map((q) => q.id));
    const closedProc = new Set(closed.map((q) => q.process_number).filter(Boolean));
    for (const p of policies) {
      if (p.status && p.status !== 'active') continue;
      const linked = (p.quote_id && closedIds.has(p.quote_id)) || (p.process_number && closedProc.has(p.process_number));
      if (!linked) {
        divergences.push({
          kind: 'apolice_orfa',
          process_number: p.process_number || '',
          client_name: p.client_name || '',
          policy_id: p.id || '',
          policy_number: p.policy_number || '',
          detail: 'Apólice ativa sem fechamento efetivado vinculado',
          link: p.id ? `/gestao-apolices/${p.id}` : '/gestao-apolices',
        });
      }
    }

    // === Notifica Masters em tempo real (dedupe por dia + título) ===
    let notified = 0;
    if (divergences.length > 0) {
      const allUsers = await svc.entities.User.list();
      const masters = allUsers.filter((u) => u.role === 'master' || u.role === 'admin');
      const today = new Date().toISOString().slice(0, 10);
      const title = `Conciliação diária: ${divergences.length} divergência(s) fechamento×apólice`;
      const preview = divergences.slice(0, 5)
        .map((d) => `• ${d.process_number || '—'} ${d.client_name || ''}: ${d.detail}`)
        .join('\n');
      const message = preview + (divergences.length > 5 ? `\n…e mais ${divergences.length - 5} divergência(s)` : '');

      for (const m of masters) {
        try {
          const existing = await svc.entities.Notification.filter({ user_email: m.email, type: 'system' });
          const already = (existing || []).some((n) => n.title === title && (n.created_date || '').slice(0, 10) === today);
          if (already) continue;
          await svc.entities.Notification.create({
            user_email: m.email,
            type: 'system',
            title,
            message,
            link: '/gestao-apolices',
            read: false,
          });
          notified++;
        } catch (_) { /* ignore individual failures */ }
      }
    }

    return Response.json({
      success: true,
      run_by: user.email,
      divergences_count: divergences.length,
      divergences: divergences.slice(0, 100),
      masters_notified: notified,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}