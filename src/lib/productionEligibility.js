// Regra comercial: cancelamento sem pagamento não é produção nem fechamento.
// Não altera o histórico financeiro e não presume zero quando as parcelas são desconhecidas.
const cancellationTypes = new Set(['cancelamento_solicitado', 'cancelamento_inadimplencia']);
const orderKey = (m) => `${m.record_date || ''}|${m.created_date || ''}|${m.id || ''}`;

export function createProductionFilter(movements = [], policies = []) {
  const latest = new Map();
  const remember = (key, movement) => {
    if (key && movement && (!latest.has(key) || orderKey(movement) > orderKey(latest.get(key)))) {
      latest.set(key, movement);
    }
  };
  for (const movement of movements) {
    if (movement.is_canceled || (!cancellationTypes.has(movement.type) && movement.type !== 'reativacao')) continue;
    remember(movement.policy_id, movement);
    if (movement.quote_id) remember(`quote-${movement.quote_id}`, movement);
  }
  // O mesmo processo pode ser consultado pela apólice formal ou pela cotação de origem.
  for (const policy of policies) {
    if (!policy.quote_id) continue;
    const quoteKey = `quote-${policy.quote_id}`;
    remember(quoteKey, latest.get(policy.id));
    remember(policy.id, latest.get(quoteKey));
  }
  return (record) => {
    const candidates = [latest.get(record.id), latest.get(`quote-${record.quote_id || record.id}`)].filter(Boolean);
    const movement = candidates.sort((a, b) => orderKey(b).localeCompare(orderKey(a)))[0];
    if (!movement || !cancellationTypes.has(movement.type)) return true;
    const paid = movement.cancel_paid_installments;
    return !(paid !== null && paid !== undefined && paid !== '' && Number(paid) === 0);
  };
}