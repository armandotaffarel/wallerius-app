import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Limite por execução — mantém cada rodada leve para não onerar o sistema.
const BATCH_LIMIT = 200;
const RESELLER_CACHE = new Map();
const USER_CACHE = new Map();

async function getResellerGrupoId(base44, resellerId) {
  if (!resellerId) return null;
  if (RESELLER_CACHE.has(resellerId)) return RESELLER_CACHE.get(resellerId);
  const r = await base44.asServiceRole.entities.Reseller.get(resellerId).catch(() => null);
  const g = r?.grupo_id || null;
  RESELLER_CACHE.set(resellerId, g);
  return g;
}

// Fallback — derivar grupo_id do vendedor (User.grupo_id) quando o reseller_id
// estiver vazio ou inválido (placeholders legados como "TODAS").
async function getUserGrupoIdByEmail(base44, email) {
  if (!email) return null;
  if (USER_CACHE.has(email)) return USER_CACHE.get(email);
  const users = await base44.asServiceRole.entities.User.filter({ email }).catch(() => []);
  const g = users?.[0]?.data?.grupo_id || users?.[0]?.grupo_id || null;
  USER_CACHE.set(email, g);
  return g;
}

async function resolveGrupoId(base44, { reseller_id, salesperson_email }) {
  // 1. reseller_id válido (não é placeholder)
  const isPlaceholder = !reseller_id || ['TODAS', 'todos', 'todas', 'null', 'undefined'].includes(String(reseller_id).trim().toLowerCase());
  if (!isPlaceholder) {
    const g = await getResellerGrupoId(base44, reseller_id);
    if (g) return g;
  }
  // 2. fallback: vendedor
  return await getUserGrupoIdByEmail(base44, salesperson_email);
}

// Backfill de grupo_id em Quote e Policy:
//  - Deriva grupo_id a partir do reseller_id vinculado (Reseller.grupo_id)
//  - Modos: 'auto' (agendado, service role), 'preview' (conta sem gravar),
//    'apply' (grava — exige role master/backoffice quando invocada via UI)
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    let body = {};
    try { body = await req.json(); } catch { body = {}; }
    const mode = body.mode || 'auto';
    const limit = Math.min(Number(body.limit) || BATCH_LIMIT, BATCH_LIMIT);

    // Modo 'apply' (uso manual) exige usuário autenticado master/backoffice.
    if (mode === 'apply') {
      const user = await base44.auth.me().catch(() => null);
      if (!user || !['master', 'backoffice'].includes(user.role)) {
        return Response.json({ error: 'Forbidden: apenas master/backoffice podem aplicar correções manualmente.' }, { status: 403 });
      }
    }

    const stats = {
      mode,
      quotes_scanned: 0,
      quotes_fixed: 0,
      policies_scanned: 0,
      policies_fixed: 0,
      orphans: []
    };

    // --- Quotes sem grupo_id ---
    const quotesMissing = await base44.asServiceRole.entities.Quote.filter(
      { grupo_id: null }, '-created_date', limit
    ).catch(() => []);
    stats.quotes_scanned = quotesMissing.length;
    const quoteUpdates = [];
    for (const q of quotesMissing) {
      const grupo_id = await resolveGrupoId(base44, { reseller_id: q.reseller_id, salesperson_email: q.salesperson_email });
      if (!grupo_id) {
        stats.orphans.push({ entity: 'Quote', id: q.id, process_number: q.process_number, reseller_id: q.reseller_id || null, salesperson_email: q.salesperson_email || null });
        continue;
      }
      quoteUpdates.push({ id: q.id, grupo_id });
    }
    if (mode !== 'preview' && quoteUpdates.length) {
      await base44.asServiceRole.entities.Quote.bulkUpdate(quoteUpdates);
    }
    stats.quotes_fixed = quoteUpdates.length;

    // --- Policies sem grupo_id ---
    const policiesMissing = await base44.asServiceRole.entities.Policy.filter(
      { grupo_id: null }, '-created_date', limit
    ).catch(() => []);
    stats.policies_scanned = policiesMissing.length;
    const policyUpdates = [];
    for (const p of policiesMissing) {
      const grupo_id = await resolveGrupoId(base44, { reseller_id: p.reseller_id, salesperson_email: p.salesperson_email });
      if (!grupo_id) {
        stats.orphans.push({ entity: 'Policy', id: p.id, policy_number: p.policy_number, reseller_id: p.reseller_id || null, salesperson_email: p.salesperson_email || null });
        continue;
      }
      policyUpdates.push({ id: p.id, grupo_id });
    }
    if (mode !== 'preview' && policyUpdates.length) {
      await base44.asServiceRole.entities.Policy.bulkUpdate(policyUpdates);
    }
    stats.policies_fixed = policyUpdates.length;

    return Response.json({ ok: true, stats });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}