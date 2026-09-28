import { normalizeStage, STAGE_LEGACY_MAP } from '@/lib/crmStageMap';
export function pipelineStages(id) {
  const normalized = normalizeStage(id);
  return [...new Set([id, normalized, ...Object.keys(STAGE_LEGACY_MAP).filter(key => STAGE_LEGACY_MAP[key] === normalized)])];
}
export function pipelineTotal(rows, ids) {
  const matching = ids ? rows.filter(row => ids.includes(normalizeStage(row.stage))) : rows;
  return matching.reduce((total,row) => ({ count: total.count + row.count, premium: total.premium + (row.sum_estimated_premium || 0) }), {count:0,premium:0});
}