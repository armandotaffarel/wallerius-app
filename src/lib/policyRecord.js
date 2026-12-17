import { base44 } from '@/api/base44Client';
import { quoteToPolicyLike } from '@/lib/quoteToPolicyLike';

export const isQuotePolicy = (policy) => String(policy?.id || '').startsWith('quote-');
const fields = ['policy_number', 'insurer', 'insurance_line', 'premium', 'net_premium', 'start_date', 'end_date', 'client_name', 'status', 'commission_rate', 'commission_value', 'documents', 'salesperson_email', 'salesperson_name', 'reseller_id', 'grupo_id'];

export async function getPolicyRecord(id) {
  return id.startsWith('quote-')
    ? quoteToPolicyLike(await base44.entities.Quote.get(id.slice(6)))
    : base44.entities.Policy.get(id);
}

// Keep quote-backed records linked to their original process; never create a duplicate Policy.
export async function updatePolicyRecord(policy, changes) {
  const patch = Object.fromEntries(fields.filter(k => changes[k] !== undefined).map(k => [k, changes[k]]));
  if (!isQuotePolicy(policy)) return base44.entities.Policy.update(policy.id, patch);
  const quote = await base44.entities.Quote.get(policy.id.slice(6));
  // Vendedor/revenda são gravados no próprio processo: é o que move a produção
  // nas demais telas (dashboards, relatórios, comissões), não apenas em Apólices.
  const attribution = {};
  ['salesperson_email', 'salesperson_name', 'reseller_id', 'grupo_id'].forEach((k) => {
    if (changes[k] !== undefined) attribution[k] = changes[k];
  });
  const saved = await base44.entities.Quote.update(quote.id, {
    ...attribution,
    transmission_data: {
      ...quote.transmission_data,
      policy_adjustments: { ...quote.transmission_data?.policy_adjustments, ...patch },
    },
  });
  return quoteToPolicyLike(saved);
}