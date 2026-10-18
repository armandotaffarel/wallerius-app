import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Backup do banco de dados: exporta as entidades principais para CSVs e sobe
// cada um no storage PRIVADO da Base44 (stored privately). Registra metadados
// na entidade DatabaseBackup (master-only) e limpa backups antigos (7 dias).
// Nada sai da plataforma — atende ao requisito de "bloquear acesso externo".
//
// Auth: workflow (rodando como admin/master) ou chamada manual de um master.
// Não usa segredo compartilhado — segue o padrão recomendado de auth.me().

const RETENTION_DAYS = 7;

// Entidades de negócio incluídas no backup. Adicionar/remover aqui conforme necessidade.
const ENTITIES = [
  'Policy', 'Quote', 'Client', 'Commission', 'CRMOpportunity', 'Task', 'Renewal',
  'PolicyMovement', 'CommissionConciliation', 'PassThroughPayment', 'QuotePresentation',
  'Preposto', 'Reseller', 'Goal', 'OperatorGroup',
];

const csvCell = (v) => {
  if (v === null || v === undefined) return '""';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return `"${s.replace(/"/g, '""')}"`;
};

const toCsv = (records) => {
  if (!records.length) return '\uFEFF';
  const keySet = new Set();
  for (const r of records) for (const k of Object.keys(r)) keySet.add(k);
  const header = [...keySet];
  const lines = [header.map(csvCell).join(';')];
  for (const r of records) lines.push(header.map((k) => csvCell(r[k])).join(';'));
  return '\uFEFF' + lines.join('\r\n');
};

// Lê todos os registros de uma entidade paginando via cursor (cap de segurança 5000).
async function fetchAll(base44, name, cap = 5000) {
  const entity = base44.asServiceRole.entities[name];
  if (!entity || typeof entity.list !== 'function') return [];
  const out = [];
  try {
    let page = await entity.list({ sort: '-created_date', limit: 500 });
    out.push(...(page.items || []));
    let cursor = page.next_cursor;
    while (cursor && out.length < cap) {
      page = await entity.list({ sort: '-created_date', limit: 500, cursor });
      out.push(...(page.items || []));
      cursor = page.next_cursor;
    }
  } catch (_) {
    // entidade inacessível no service role — segue com o que conseguiu
  }
  return out;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // Auth: workflow (admin/master) ou master manual. Sem segredo compartilhado.
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['master', 'admin'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
    const triggeredBy = user.role === 'master' && !req.headers.get('x-base44-workflow') ? 'manual' : 'schedule';

    const files = [];
    const entity_counts = {};
    let total_records = 0;

    for (const name of ENTITIES) {
      const records = await fetchAll(base44, name);
      entity_counts[name] = records.length;
      total_records += records.length;
      const csv = toCsv(records);
      const fileName = `backup_${name}_${Date.now()}.csv`;
      const file = new File([csv], fileName, { type: 'text/csv;charset=utf-8' });
      const up = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
      files.push({ entity: name, file_uri: up.file_uri || up.file_url, file_name: fileName, rows: records.length });
    }

    const backup_at = new Date().toISOString();
    const record = await base44.asServiceRole.entities.DatabaseBackup.create({
      backup_at,
      triggered_by: triggeredBy,
      entity_counts,
      total_records,
      files,
    });

    // Limpeza: remove registros de backup antigos (mantém RETENTION_DAYS).
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 86400000).toISOString();
    try {
      await base44.asServiceRole.entities.DatabaseBackup.deleteMany({ backup_at: { $lt: cutoff } });
    } catch (_) { /* não bloqueia o backup por falha de limpeza */ }

    return Response.json({
      success: true,
      backup_id: record.id,
      backup_at,
      triggered_by: triggeredBy,
      total_records,
      entity_counts,
      files_count: files.length,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}