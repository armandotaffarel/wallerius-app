import { normalizeStage } from '@/lib/crmStageMap';
import { crmToday } from '@/lib/crmWorkspace';

// Prioridade calculada pelo próximo passo (fuso America/Sao_Paulo).
// Alta: retorno vencido, contato previsto para hoje ou oportunidade ativa sem data de próximo passo.
// Média: próximo contato entre amanhã e os próximos sete dias.
// Baixa: retorno programado para depois de sete dias.
// Rascunhos e negócios encerrados (perdido/lost/won) ficam fora da fila.
export function crmPriority(opp, today) {
  const t = today || crmToday();
  if (opp.is_draft || ['perdido', 'lost', 'won'].includes(opp.stage)) {
    return { level: 'none', label: 'Fora da fila', reason: 'Rascunho ou encerrado', color: 'hsl(215 20% 60%)' };
  }
  const d = (opp.next_followup || '').slice(0, 10);
  if (!d) return { level: 'alta', label: 'Alta', reason: 'Oportunidade ativa sem data de próximo passo', color: 'hsl(0 72% 51%)' };
  if (d < t) return { level: 'alta', label: 'Alta', reason: 'Retorno vencido', color: 'hsl(0 72% 51%)' };
  if (d === t) return { level: 'alta', label: 'Alta', reason: 'Contato previsto para hoje', color: 'hsl(0 72% 51%)' };
  const diff = Math.round((new Date(d + 'T00:00:00') - new Date(t + 'T00:00:00')) / 86400000);
  if (diff <= 7) return { level: 'media', label: 'Média', reason: `Próximo contato em ${diff} dia(s)`, color: 'hsl(38 92% 50%)' };
  return { level: 'baixa', label: 'Baixa', reason: 'Retorno programado para depois de 7 dias', color: 'hsl(152 71% 40%)' };
}

export const PRIORITY_STYLES = {
  alta: { dot: 'hsl(0 72% 51%)', text: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200' },
  media: { dot: 'hsl(38 92% 50%)', text: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' },
  baixa: { dot: 'hsl(152 71% 40%)', text: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  none: { dot: 'hsl(215 20% 60%)', text: 'text-muted-foreground', bg: 'bg-muted', border: 'border-border' },
};

export const QUICK_FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'atrasados', label: 'Atrasados' },
  { id: 'hoje', label: 'Hoje' },
  { id: 'sem_agendamento', label: 'Sem agendamento' },
  { id: 'rascunhos', label: 'Rascunhos' },
];

// Filtro rápido no cliente (a lista de prospects já vem carregada).
export function applyQuickFilter(opp, id, today) {
  const t = today || crmToday();
  const closed = ['perdido', 'lost', 'won'].includes(opp.stage);
  const draft = !!opp.is_draft;
  const active = !closed && !draft;
  const d = (opp.next_followup || '').slice(0, 10);
  switch (id) {
    case 'rascunhos': return draft;
    case 'atrasados': return active && !!d && d < t;
    case 'hoje': return active && d === t;
    case 'sem_agendamento': return active && !d;
    default: return active; // todos
  }
}

// Ramo → categoria do produto (preenche automaticamente no cadastro guiado,
// evitando perguntas duplicadas). O ramo pode ser identificado depois na
// prospecção inicial; os dados técnicos são exigidos ao avançar para cotação.
export const RAMO_TO_PRODUCT = {
  rural: 'rural',
  agricola: 'rural',
  lavoura: 'rural',
  'seguro agricola': 'rural',
  equipamento: 'equipment',
  equipamentos: 'equipment',
  pivo: 'equipment',
  pivos: 'equipment',
  'maquinas e equipamentos': 'equipment',
  patrimonial: 'patrimonial',
  patrimonio: 'patrimonial',
  empresarial: 'corporate',
  empresa: 'corporate',
  frota: 'fleet',
  veiculos: 'fleet',
  'frota automotiva': 'fleet',
  auto: 'auto',
  automovel: 'auto',
  carro: 'auto',
  vida: 'life',
  vidas: 'life',
  'seguro de vida': 'life',
  rc: 'liability',
  'responsabilidade civil': 'liability',
  transportes: 'liability',
  transporte: 'liability',
  garantia: 'other',
};
export function productFromRamo(ramo) {
  if (!ramo) return undefined;
  const key = String(ramo).toLowerCase().trim();
  return RAMO_TO_PRODUCT[key] || undefined;
}