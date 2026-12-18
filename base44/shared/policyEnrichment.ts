// Réplica backend da lógica de enriquecimento de apólices usada pelo Dashboard
// (src/lib/quoteToPolicyLike.js + src/lib/policyMovementEnricher.js + src/lib/postEmission.js).
// Fonte única de verdade para que relatórios/automacoes batam EXATAMENTE com os KPIs
// exibidos no Dashboard — prêmio e comissão já líquidos de movimentações pós-emissão.

export const round = (v: number): number => Math.round((Number(v) || 0) * 100) / 100;

// Converte um processo fechado (Quote status=negocio_efetivado) para o mesmo formato
// de uma apólice, para entrar nos mesmos totais/gráficos. start_date = início de vigência.
export function quoteToPolicyLike(q: any): any {
  return {
    policy_number: q.process_number,
    insurer: q.closed_insurer || q.insurer,
    insurance_line: q.type,
    premium: q.total_premium || q.net_premium || 0,
    net_premium: q.net_premium || 0,
    start_date: q.closing_coverage_start || q.effectuated_at || q.updated_date,
    coverage_start: q.closing_coverage_start || "",
    end_date: q.closing?.coverage_end || q.transmission_data?.coverage_end || "",
    client_id: q.client_id || "",
    client_name: q.client_name,
    reseller_id: q.reseller_id,
    salesperson_email: q.salesperson_email,
    salesperson_name: q.salesperson_name,
    status: "active",
    commission_rate: q.commission_rate_worked || 0,
    commission_value: q.worked_commission || 0,
    documents: [],
    created_date: q.effectuated_at || q.created_date,
    ...q.transmission_data?.policy_adjustments,
    id: `quote-${q.id}`,
    quote_id: q.id,
    process_number: q.process_number,
    installments_count: q.installments_count || q.closing?.installments_count,
  };
}

// Comissão original prevista = prêmio líquido × % comissão.
export const originalCommission = (p: any): number =>
  round((Number(p?.net_premium || p?.premium) || 0) * ((Number(p?.commission_rate) || 0) / 100));

export const originalNetPremium = (p: any): number => round(Number(p?.net_premium || p?.premium) || 0);

// Soma algébrica das movimentações ativas (não canceladas logicamente) por tipo.
const sumMovements = (movements: any[], types: string[], field = "commission_delta"): number =>
  round((movements || [])
    .filter((m) => !m.is_canceled && types.includes(m.type))
    .reduce((s: number, m: any) => s + Number(m[field] || 0), 0));

// Comissão prevista atualizada = original + variações algébricas.
export function predictedUpdatedCommission(policy: any, movements: any[]): number {
  const original = originalCommission(policy);
  if (!movements || movements.length === 0) return original;
  const increases = sumMovements(movements, ["endosso_aumento", "endosso_sem_alteracao", "alteracao_comissao", "reativacao", "regularizacao", "renovacao"]);
  const decreases = sumMovements(movements, ["endosso_reducao", "endosso_restituicao", "cancelamento_solicitado", "cancelamento_inadimplencia", "encerramento"]);
  return round(original + increases + decreases);
}

// Prêmio vigente atualizado = original + variações algébricas (premium_delta com sinal).
export function vigenteNetPremium(policy: any, movements: any[]): number {
  const original = originalNetPremium(policy);
  if (!movements || movements.length === 0) return original;
  const increases = sumMovements(movements, ["endosso_aumento", "endosso_sem_alteracao", "reativacao", "regularizacao", "renovacao"], "premium_delta");
  const decreases = sumMovements(movements, ["endosso_reducao", "endosso_restituicao", "cancelamento_solicitado", "cancelamento_inadimplencia", "encerramento"], "premium_delta");
  return round(original + increases + decreases);
}

// Status da apólice derivado das movimentações.
export function computeApolicyStatus(policy: any, movements: any[]): string {
  const active = (movements || []).filter((m) => !m.is_canceled);
  const latest = active
    .filter((m) => ["cancelamento_solicitado", "cancelamento_inadimplencia", "reativacao", "encerramento"].includes(m.type))
    .sort((a, b) => (b.record_date || "").localeCompare(a.record_date || ""))[0];
  if (latest?.type === "encerramento") return "encerrada";
  if (latest?.type === "reativacao") return "reativada";
  if (latest?.type === "cancelamento_solicitado") return "cancelada_por_solicitacao";
  if (latest?.type === "cancelamento_inadimplencia") return "cancelada_por_inadimplencia";
  return policy?.status || "pending";
}

// Indexa movimentações ativas por policy_id.
export function indexMovementsByPolicy(movements: any[] = []): Map<string, any[]> {
  const byPolicy = new Map<string, any[]>();
  for (const m of movements) {
    if (!m || !m.policy_id || m.is_canceled) continue;
    const list = byPolicy.get(m.policy_id) || [];
    list.push(m);
    byPolicy.set(m.policy_id, list);
  }
  return byPolicy;
}

// Enriquece cada apólice com prêmio, comissão e status "vigentes" — aplica
// movimentações pós-emissão algebricamente, igual ao Dashboard.
export function applyMovementsToPolicies(policies: any[] = [], movementsByPolicy: Map<string, any[]> = new Map()): any[] {
  return (policies || []).map((p) => {
    const mv = movementsByPolicy.get(p.id) || [];
    if (!mv.length) return p;
    const vigenteNet = vigenteNetPremium(p, mv);
    const previsto = predictedUpdatedCommission(p, mv);
    const statusVigente = computeApolicyStatus(p, mv);
    const sumPremiumDelta = round(mv.reduce((s, m) => s + Number(m.premium_delta || 0), 0));
    const vigentePremium = round((Number(p._orig_premium ?? p.premium) || 0) + sumPremiumDelta);
    return {
      ...p,
      _orig_net_premium: p._orig_net_premium ?? p.net_premium,
      _orig_premium: p._orig_premium ?? p.premium,
      _orig_commission_value: p._orig_commission_value ?? p.commission_value,
      _orig_status: p._orig_status ?? p.status,
      net_premium: vigenteNet,
      premium: vigentePremium,
      commission_value: previsto,
      status: statusVigente,
      _has_movements: true,
      _movement_count: mv.length,
    };
  });
}

// Chave de mês YYYY-MM a partir do início de vigência (start_date).
export const monthKey = (item: any): string | null => {
  const src = item.start_date || item.coverage_start || item.created_date;
  if (!src) return null;
  return String(src).slice(0, 7);
};