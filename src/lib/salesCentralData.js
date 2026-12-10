// Fonte única de dados da Central de Vendedores.
// Reaproveita EXATAMENTE a mesma lógica de enriquecimento do Dashboard
// (policies reais + quotes negocio_efetivado convertidos + movimentações pós-emissão),
// garantindo que prêmio/comissão/apólices batam com o Dashboard e relatórios.
//
// NÃO cria segunda fonte de cálculo. Todos os indicadores derivam destes dados.

import { base44 } from "@/api/base44Client";
import { createProductionFilter } from "@/lib/productionEligibility";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import {
  indexMovementsByPolicy,
  applyMovementsToPolicies,
} from "@/lib/policyMovementEnricher";
import { withRetry, batchedAll } from "@/lib/retry";
import {
  selectGoalForPeriod,
  fechamentoMonth,
  isNovoNegocio,
  periodPace,
} from "@/lib/goalPeriod";

export const TERMINAL_QUOTE_STATUSES = [
  "apolice_emitida",
  "negocio_efetivado",
  "negocio_perdido",
  "cancelada",
];

const MONTH_KEY = (item) => {
  const src =
    item.start_date || item.closing_coverage_start || item.effectuated_at || item.created_date;
  if (!src) return null;
  return String(src).slice(0, 7);
};

// Um registro pertence ao vendedor? Mesma regra de atribuição usada em
// computeVendedorMetrics (preposto por ID + casamento por e-mail).
export function sellerMatchesPolicy(item, vendedor) {
  if (!vendedor) return true;
  if (vendedor.preposto_id && item.preposto_id === vendedor.preposto_id) return true;
  const email = vendedor.email;
  if (!email) return false;
  return (
    item.salesperson_email === email ||
    item.preposto_email === email ||
    item.preposto1_vendedor_email === email ||
    item.preposto2_vendedor_email === email
  );
}

const nowISO = () => new Date().toISOString();
const todayStart = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const fmtBRL = (v) =>
  `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const safeNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// Lista usuários vendedores ativos. Usa a função existente listUsersByRole para
// contornar a RLS de leitura de User (vendedores só veem o próprio registro).
export async function fetchVendedores() {
  try {
    const [res, prepostos] = await Promise.all([
      withRetry(() => base44.functions.invoke("listUsersByRole", { role: "vendedor" })).catch(() => ({})),
      withRetry(() => base44.entities.Preposto.list("-created_date", 500)).catch(() => []),
    ]);
    const users = res?.users || res?.data?.users || [];
    const fromUsers = (users)
      // O status do User é "active"/"inactive"; o preposto usa "ativo"/"inativo".
      // Comparar só com "inativo" mantinha usuários inativos na equipe.
      .filter((u) => !["inativo", "inactive"].includes(String(u.status || "").toLowerCase()))
      .map((u) => ({
        id: u.id,
        email: u.email,
        full_name: u.full_name,
        display_name: u.display_name,
        nickname: u.nickname,
        reseller_id: u.reseller_id,
        status: u.status,
        is_preposto: false,
      }));
    // Prepostos entram como vendedores para mensuração de produção — com ou sem e-mail.
    // A chave de vinculação é o preposto_id (ID da entidade Preposto), não o e-mail.
    const fromPrepostos = (prepostos || [])
      .filter((p) => p.status !== "inativo")
      .map((p) => ({
        id: p.id,
        email: p.email || `preposto:${p.id}`,
        full_name: p.nome,
        display_name: p.nome,
        nickname: p.nome,
        reseller_id: p.reseller_id,
        status: p.status,
        is_preposto: true,
        preposto_id: p.id,
      }));
    // Merge: vendedores cadastrados por e-mail + prepostos por ID. Quando o preposto
    // já tem cadastro (mesmo e-mail de um usuário), o preposto_id é anexado ao próprio
    // usuário. Antes o preposto era simplesmente descartado, o preposto_id saía do
    // conjunto de produção reivindicada e o mesmo fechamento contava duas vezes
    // (para o vendedor por e-mail e para o preposto).
    const byEmail = new Map();
    const merged = [];
    for (const v of fromUsers) {
      const key = String(v.email || "").toLowerCase();
      if (key && byEmail.has(key)) continue;
      if (key) byEmail.set(key, v);
      merged.push(v);
    }
    const seenPrepostoIds = new Set();
    for (const p of fromPrepostos) {
      if (seenPrepostoIds.has(p.preposto_id)) continue;
      seenPrepostoIds.add(p.preposto_id);
      const key = String(p.email || "").toLowerCase();
      const existing = key && !key.startsWith("preposto:") ? byEmail.get(key) : null;
      if (existing) {
        existing.preposto_id = p.preposto_id;
        existing.is_preposto = true;
        continue;
      }
      merged.push(p);
    }
    return merged;
  } catch (e) {
    return [];
  }
}

// Carrega todo o conjunto base usado pelo Dashboard, já enriquecido.
export async function loadSalesCentralBase() {
  // Lotes de 3 chamadas para reduzir requisições concorrentes e evitar 429
  // (limite de taxa da plataforma). Cada chamada tem re-tentativa com backoff.
  const [
    policiesRaw, quotesRaw, movementsRaw,
    clientsRaw, tasksRaw, opportunitiesRaw,
    goalsRaw, resellersRaw,
  ] = await batchedAll([
    () => withRetry(() => base44.entities.Policy.list("-created_date", 3000)).catch(() => []),
    () => withRetry(() => base44.entities.Quote.list("-created_date", 3000)).catch(() => []),
    () => withRetry(() => base44.entities.PolicyMovement.list("-created_date", 3000)).catch(() => []),
    () => withRetry(() => base44.entities.Client.list("-created_date", 3000)).catch(() => []),
    () => withRetry(() => base44.entities.Task.list("-created_date", 3000)).catch(() => []),
    () => withRetry(() => base44.entities.CRMOpportunity.list("-created_date", 1000)).catch(() => []),
    () => withRetry(() => base44.entities.Goal.list("-created_date", 500)).catch(() => []),
    () => withRetry(() => base44.entities.Reseller.list("name", 500)).catch(() => []),
  ], 3);

  const effectuatedAsPolicies = quotesRaw
    .filter((q) => q.status === "negocio_efetivado")
    .map(quoteToPolicyLike);
  const mergedPolicies = [...policiesRaw, ...effectuatedAsPolicies];
  const movementsByPolicy = indexMovementsByPolicy(movementsRaw);
  const enrichedPolicies = applyMovementsToPolicies(mergedPolicies, movementsByPolicy);

  return {
    policies: enrichedPolicies.filter(createProductionFilter(movementsRaw, policiesRaw)),
    quotes: quotesRaw,
    movements: movementsRaw,
    clients: clientsRaw,
    tasks: tasksRaw,
    opportunities: opportunitiesRaw,
    goals: goalsRaw,
    resellers: resellersRaw,
  };
}

// Dias úteis restantes no mês corrente (seg–sex, sem feriados por enquanto).
export function businessDaysRemaining(reference = new Date()) {
  const end = new Date(reference.getFullYear(), reference.getMonth() + 1, 0);
  let count = 0;
  const cur = new Date(reference);
  cur.setHours(0, 0, 0, 0);
  while (cur <= end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return Math.max(count, 0);
}

export function businessDaysElapsed(reference = new Date()) {
  const start = new Date(reference.getFullYear(), reference.getMonth(), 1);
  let count = 0;
  const cur = new Date(start);
  while (cur <= reference) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return Math.max(count, 0);
}

// Métricas por vendedor dentro do período (início de vigência = start_date).
// claimedPrepostoIds: conjunto dos preposto_id que possuem um vendedor-preposto
// ativo na lista. Quando uma apólice/quote tem preposto_id vinculado a um desses,
// a produção pertence ao preposto — não deve ser contada também para o usuário
// cadastrado via salesperson_email (evita duplicidade no ranking, ex.: processo
// do FERNANDO TAFARELO atribuído simultaneamente ao mateus e à Elizete).
export function computeVendedorMetrics(base, vendedor, periodKey, claimedPrepostoIds) {
  const email = vendedor.email;
  const prepostoId = vendedor.preposto_id;
  const claimedIds = claimedPrepostoIds || new Set();
  const belongsToActivePreposto = (p) =>
    p.preposto_id && claimedIds.has(p.preposto_id) && p.preposto_id !== prepostoId;

  const policiesMine = base.policies.filter((p) => {
    // Preposto vinculado por ID (não requer e-mail)
    if (prepostoId && p.preposto_id === prepostoId) return true;
    // Se a apólice pertence a um preposto ativo diferente, não conta para este usuário
    if (belongsToActivePreposto(p)) return false;
    // Vendedor cadastrado ou preposto com e-mail — casamento por e-mail
    return (
      p.salesperson_email === email ||
      p.preposto_email === email ||
      p.preposto1_vendedor_email === email ||
      p.preposto2_vendedor_email === email
    );
  });
  const inPeriod = Array.isArray(periodKey)
    ? policiesMine.filter((p) => periodKey.includes(MONTH_KEY(p)))
    : periodKey ? policiesMine.filter((p) => MONTH_KEY(p) === periodKey) : policiesMine;

  const premium = inPeriod.reduce((s, p) => s + safeNum(p.premium), 0);
  const commission = inPeriod.reduce((s, p) => s + safeNum(p.commission_value), 0);
  const netPremium = inPeriod.reduce((s, p) => s + safeNum(p.net_premium || p.premium), 0);
  const closedDeals = inPeriod.length;
  // Soma das taxas de comissão (%) por processo — base da métrica "Média de Comissão".
  const commissionRateSum = inPeriod.reduce((s, p) => s + safeNum(p.commission_rate), 0);

  // Cotações em aberto (todas, não por período) — indicador operacional.
  const openQuotes = base.quotes.filter(
    (q) => {
      if (TERMINAL_QUOTE_STATUSES.includes(q.status)) return false;
      if (prepostoId && q.preposto_id === prepostoId) return true;
      if (belongsToActivePreposto(q)) return false;
      // Mesmos vínculos usados para as apólices (inclui Preposto 1 e 2), senão o
      // vendedor via a produção no prêmio mas não a cotação em aberto correspondente.
      return (
        q.salesperson_email === email ||
        q.preposto_email === email ||
        q.preposto1_vendedor_email === email ||
        q.preposto2_vendedor_email === email
      );
    }
  ).length;

  // Conversão = fechados / (fechados + abertos) no período.
  const eligibleCount = closedDeals + openQuotes;
  const conversion = eligibleCount > 0 ? Math.round((closedDeals / eligibleCount) * 100) : 0;

  // Pipeline = oportunidades abertas (CRM) + cotações em aberto.
  const openOpps = base.opportunities.filter(
    (o) =>
      o.salesperson_email === email &&
      !["won", "lost"].includes(o.stage)
  );
  const pipelineValue = openOpps.reduce((s, o) => s + safeNum(o.estimated_premium), 0);

  // Clientes na carteira do vendedor.
  const clientsCount = base.clients.filter(
    (c) => c.salesperson_email === email
  ).length;

  // Pendências (tasks vencidas e não concluídas).
  const now = todayStart();
  const overdueTasks = base.tasks.filter(
    (t) =>
      t.assignee_email === email &&
      !t.completed &&
      t.due_date &&
      new Date(t.due_date) < now
  ).length;

  // Última atividade (task mais recente atualizada pelo vendedor).
  const myTasks = base.tasks
    .filter((t) => t.assignee_email === email)
    .sort((a, b) => new Date(b.updated_date || 0) - new Date(a.updated_date || 0));
  const lastActivity = myTasks[0]?.updated_date || myTasks[0]?.due_date || null;

  // Carga de atendimento = clientes + oportunidades abertas + pendências.
  const workload = clientsCount + openOpps.length + overdueTasks;

  // Meta do vendedor PARA O PERÍODO SELECIONADO (mensal, trimestral ou anual),
  // com o alvo proporcional quando a meta cobre uma janela diferente da escolhida.
  const goalSelection = selectGoalForPeriod(base.goals, email, periodKey);
  const goalValue = goalSelection ? safeNum(goalSelection.value) : 0;

  // Realizado da meta: seguros novos efetivados na janela (mesma base da tela Metas —
  // data do fechamento, sem renovações de carteira nem endossos).
  const periodMonthsList = Array.isArray(periodKey) ? periodKey : periodKey ? [periodKey] : null;
  const goalPremium = base.quotes
    .filter((q) => q.status === "negocio_efetivado" && isNovoNegocio(q))
    .filter((q) => {
      if (prepostoId && q.preposto_id === prepostoId) return true;
      if (belongsToActivePreposto(q)) return false;
      return (
        q.salesperson_email === email ||
        q.preposto_email === email ||
        q.preposto1_vendedor_email === email ||
        q.preposto2_vendedor_email === email
      );
    })
    .filter((q) => (periodMonthsList ? periodMonthsList.includes(fechamentoMonth(q)) : true))
    .reduce((s, q) => s + safeNum(q.total_premium || q.net_premium), 0);

  const achievement = goalValue > 0 ? Math.round((goalPremium / goalValue) * 100) : 0;

  // Projeção: média diária do período × dias úteis restantes DO PERÍODO.
  const pace = periodPace(periodKey);
  const elapsed = Math.max(pace.elapsed, 1);
  const dailyAvg = goalPremium / elapsed;
  const remaining = pace.remaining;
  const projection = goalPremium + dailyAvg * remaining;

  const gap = goalValue - projection;

  let status = "sem_atividade";
  if (goalValue > 0) {
    if (achievement >= 100) status = "acima_meta";
    else if (projection >= goalValue) status = "no_ritmo";
    else if (achievement >= 70) status = "atencao";
    else status = "abaixo_ritmo";
  } else if (lastActivity) {
    status = "no_ritmo";
  }

  return {
    vendedor,
    email,
    premium,
    commission,
    netPremium,
    closedDeals,
    commissionRateSum,
    openQuotes,
    conversion,
    pipelineValue,
    openOppsCount: openOpps.length,
    clientsCount,
    overdueTasks,
    lastActivity,
    workload,
    goalValue,
    goalPremium,
    goalFactor: goalSelection ? goalSelection.factor : 1,
    goalPeriod: goalSelection ? goalSelection.months : [],
    periodRemaining: remaining,
    achievement,
    projection,
    gap,
    status,
  };
}

// KPIs consolidados da equipe inteira.
// Os totais de prêmio/comissão/negócios vêm direto da base (todas as apólices + quotes
// negocio_efetivado já convertidos em policy-like), filtrados pelos meses do período —
// não da soma por vendedor. Isso garante que produções sem vendedor atribuído (apólices
// importadas sem salesperson_email, quotes com e-mail não cadastrado, etc.) entrem no
// total emitido do período, refletindo o valor real e não apenas o atribuído.
export function computeTeamKpis(base, metrics, periodMonths) {
  const inPeriod = (periodMonths && periodMonths.length)
    ? base.policies.filter((p) => periodMonths.includes(MONTH_KEY(p)))
    : base.policies;

  const premium = inPeriod.reduce((s, p) => s + safeNum(p.premium), 0);
  const commission = inPeriod.reduce((s, p) => s + safeNum(p.commission_value), 0);
  const closedDeals = inPeriod.length;

  // Cotações em aberto e conversão continuam por vendedor (cotações atribuídas a alguém).
  const openQuotes = metrics.reduce((s, m) => s + m.openQuotes, 0);
  const clientsDistributed = base.clients.filter((c) => c.salesperson_email).length;
  const overdueTasks = base.tasks.filter(
    (t) => !t.completed && t.due_date && new Date(t.due_date) < todayStart()
  ).length;

  const eligible = closedDeals + openQuotes;
  const conversion = eligible > 0 ? Math.round((closedDeals / eligible) * 100) : 0;

  const teamGoal = metrics.reduce((s, m) => s + m.goalValue, 0);
  // Atingimento da meta usa a mesma base da meta (seguros novos fechados no período).
  const goalPremium = metrics.reduce((s, m) => s + (m.goalPremium || 0), 0);
  const achievement = teamGoal > 0 ? Math.round((goalPremium / teamGoal) * 100) : 0;
  const projection = metrics.reduce((s, m) => s + m.projection, 0);
  const gap = teamGoal - projection;

  return {
    premium,
    commission,
    closedDeals,
    openQuotes,
    conversion,
    clientsDistributed,
    overdueTasks,
    teamGoal,
    achievement,
    projection,
    gap,
    activeVendedores: metrics.length,
  };
}

// Funil consolidado da equipe.
export function computeTeamFunnel(base) {
  const opps = base.opportunities;
  const leads = opps.filter((o) => o.stage === "lead").length;
  const contacted = opps.filter((o) => o.stage === "contact").length;
  const cotacoes = opps.filter((o) => o.stage === "proposal").length;
  const negociacao = opps.filter((o) => o.stage === "negotiation").length;
  // "Fechados" vem da produção (cotações efetivadas + apólices), nunca do CRM
  // (stage "won"), para não somar duas vezes o mesmo negócio que já existe no
  // módulo de Cotação. O CRM mantém seu próprio histórico na aba "Fechado".
  const fechados = (base.policies || []).length;
  return { leads, contacted, cotacoes, negociacao, fechados };
}

// Prioridades de gestão — situações que precisam de intervenção.
export function computePriorities(base, vendedores) {
  const priorities = [];
  const now = todayStart();
  const h48 = new Date(now.getTime() - 48 * 3600 * 1000);
  const h24 = new Date(now.getTime() - 24 * 3600 * 1000);

  // Leads sem contato há > 48h (oportunidades stage=lead com last_contact antigo)
  for (const o of base.opportunities) {
    if (o.stage !== "lead") continue;
    const lc = o.last_contact ? new Date(o.last_contact) : null;
    if (!lc || lc < h48) {
      priorities.push({
        motivo: "Lead sem contato há mais de 48h",
        contexto: o.client_name,
        vendedor: o.salesperson_name || o.salesperson_email || "Sem responsável",
        vendedor_email: o.salesperson_email,
        tempo: lc ? Math.round((now - lc) / 3600000) + "h" : "Sem registro",
        urgencia: "alta",
        link: "/crm",
      });
    }
  }

  // Cotações pronta_enviar_vendedor / enviada_vendedor sem apresentação há > 24h
  for (const q of base.quotes) {
    if (!["pronta_enviar_vendedor", "enviada_vendedor"].includes(q.status)) continue;
    const sentAt = q.sent_to_vendor_at ? new Date(q.sent_to_vendor_at) : null;
    if (sentAt && sentAt < h24) {
      priorities.push({
        motivo: "Cotação aguardando apresentação",
        contexto: q.client_name || q.process_number,
        vendedor: q.salesperson_name || q.salesperson_email || "-",
        vendedor_email: q.salesperson_email,
        tempo: Math.round((now - sentAt) / 3600000) + "h",
        urgencia: "media",
        link: `/processo-cotacao?id=${q.id}`,
      });
    }
  }

  // Negociações sem próxima ação (em_negociacao sem next_followup)
  for (const o of base.opportunities) {
    if (o.stage !== "negotiation") continue;
    if (!o.next_followup) {
      priorities.push({
        motivo: "Negociação sem próxima ação",
        contexto: o.client_name,
        vendedor: o.salesperson_name || o.salesperson_email || "-",
        vendedor_email: o.salesperson_email,
        tempo: "-",
        urgencia: "alta",
        link: "/crm",
      });
    }
  }

  // Atividades vencidas
  for (const t of base.tasks) {
    if (t.completed || !t.due_date) continue;
    if (new Date(t.due_date) < now) {
      priorities.push({
        motivo: "Atividade vencida",
        contexto: t.title + (t.client_name ? ` — ${t.client_name}` : ""),
        vendedor: t.assignee_name || t.assignee_email || "-",
        vendedor_email: t.assignee_email,
        tempo: Math.round((now - new Date(t.due_date)) / 86400000) + "d",
        urgencia: "alta",
        link: "/tarefas",
      });
    }
  }

  // Clientes sem vendedor
  const noOwnerClients = base.clients.filter((c) => !c.salesperson_email);
  if (noOwnerClients.length > 0) {
    priorities.push({
      motivo: "Clientes sem vendedor responsável",
      contexto: `${noOwnerClients.length} clientes`,
      vendedor: "Equipe",
      vendedor_email: "",
      tempo: "-",
      urgencia: "media",
      link: "/clientes",
    });
  }

  // Ordena por urgência
  const order = { alta: 0, media: 1, baixa: 2 };
  return priorities.sort((a, b) => order[a.urgencia] - order[b.urgencia]).slice(0, 12);
}

// Distribuição de carteira por estado (região).
export function computeWalletDistribution(base) {
  const byState = {};
  const byReseller = {};
  for (const c of base.clients) {
    const st = c.state || "Sem região";
    byState[st] = (byState[st] || 0) + 1;
    const rid = c.reseller_id || "Sem revenda";
    byReseller[rid] = (byReseller[rid] || 0) + 1;
  }
  const resellerName = (id) => {
    const r = base.resellers.find((x) => x.id === id);
    return r?.name || id;
  };
  return {
    byState: Object.entries(byState)
      .map(([k, v]) => ({ label: k, value: v }))
      .sort((a, b) => b.value - a.value),
    byReseller: Object.entries(byReseller)
      .map(([k, v]) => ({ label: resellerName(k), value: v }))
      .sort((a, b) => b.value - a.value),
  };
}

// Agenda da semana: tasks com due_date na semana atual.
export function computeWeekAgenda(base, weekStart) {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 5); // seg–sex
  weekEnd.setHours(23, 59, 59, 999);
  const start = new Date(weekStart);
  start.setHours(0, 0, 0, 0);

  const tasks = base.tasks.filter((t) => {
    if (!t.due_date) return false;
    const d = new Date(t.due_date);
    return d >= start && d <= weekEnd;
  });

  const byDay = [0, 1, 2, 3, 4].map((offset) => {
    const day = new Date(start);
    day.setDate(day.getDate() + offset);
    const dayTasks = tasks.filter((t) => {
      const td = new Date(t.due_date);
      return td.toDateString() === day.toDateString();
    });
    return { date: day, tasks: dayTasks };
  });

  return byDay;
}

// Indicadores de rotina (planejado x realizado).
export function computeRoutineKpis(base, weekStart) {
  const agenda = computeWeekAgenda(base, weekStart);
  const allTasks = agenda.flatMap((d) => d.tasks);
  const planned = allTasks.length;
  const done = allTasks.filter((t) => t.completed).length;
  const overdue = allTasks.filter(
    (t) => !t.completed && t.due_date && new Date(t.due_date) < todayStart()
  ).length;
  const execution = planned > 0 ? Math.round((done / planned) * 100) : 0;

  const byType = (type) => allTasks.filter((t) => t.product === type).length;
  return { planned, done, overdue, execution, agenda, allTasks };
}

// Resumo por vendedor da execução da rotina.
export function computeRoutineByVendedor(base, weekStart) {
  const agenda = computeWeekAgenda(base, weekStart);
  const map = {};
  for (const day of agenda) {
    for (const t of day.tasks) {
      const e = t.assignee_email || "Sem responsável";
      if (!map[e]) map[e] = { planned: 0, done: 0 };
      map[e].planned++;
      if (t.completed) map[e].done++;
    }
  }
  return map;
}

// Oportunidades sem próxima ação.
export function computeOppsWithoutNextAction(base) {
  return base.opportunities
    .filter((o) => !["won", "lost"].includes(o.stage) && !o.next_followup)
    .slice(0, 8)
    .map((o) => ({
      id: o.id,
      client_name: o.client_name,
      salesperson_name: o.salesperson_name,
      stage: o.stage,
    }));
}

// Gera alertas automáticos a partir das regras padrão e dos dados vivos.
// Não duplica alertas já abertos para o mesmo dedup_key.
export function generateAlerts(base, vendedores, existingAlerts, rules) {
  const now = nowISO();
  const today = todayStart();
  const h48 = new Date(today.getTime() - 48 * 3600 * 1000);
  const h24 = new Date(today.getTime() - 24 * 3600 * 1000);
  const periodKey = now.slice(0, 7);
  const openKeys = new Set(existingAlerts.filter((a) => a.status === "aberto").map((a) => a.dedup_key));

  const make = (rule_type, rule_label, priority, category, context_label, context_link, vendedor_email, vendedor_name, dedup_key) => ({
    rule_type,
    rule_label,
    priority,
    category,
    context_label,
    context_link,
    vendedor_email,
    vendedor_name,
    status: "aberto",
    raised_at: now,
    dedup_key,
    period_key: periodKey,
    is_recurring: openKeys.has(dedup_key) || existingAlerts.some((a) => a.dedup_key === dedup_key),
  });

  const activeRule = (type) => !rules.length || rules.find((r) => r.rule_type === type)?.is_active !== false;
  const out = [];

  if (activeRule("lead_sem_contato")) {
    for (const o of base.opportunities) {
      if (o.stage !== "lead") continue;
      const lc = o.last_contact ? new Date(o.last_contact) : null;
      if (!lc || lc < h48) {
        out.push(make("lead_sem_contato", "Lead sem contato há mais de 48h", "alta", "contato", o.client_name, "/crm", o.salesperson_email, o.salesperson_name, `lead:${o.id}`));
      }
    }
  }
  if (activeRule("cotacao_sem_apresentacao")) {
    for (const q of base.quotes) {
      if (!["pronta_enviar_vendedor", "enviada_vendedor"].includes(q.status)) continue;
      const sentAt = q.sent_to_vendor_at ? new Date(q.sent_to_vendor_at) : null;
      if (sentAt && sentAt < h24) {
        out.push(make("cotacao_sem_apresentacao", "Cotação pronta sem apresentação há mais de 24h", "alta", "cotacao", q.client_name || q.process_number, `/processo-cotacao?id=${q.id}`, q.salesperson_email, q.salesperson_name, `cotacao:${q.id}`));
      }
    }
  }
  if (activeRule("negociacao_sem_acao")) {
    for (const o of base.opportunities) {
      if (o.stage !== "negotiation" || o.next_followup) continue;
      out.push(make("negociacao_sem_acao", "Negociação sem próxima ação", "alta", "contato", o.client_name, "/crm", o.salesperson_email, o.salesperson_name, `neg:${o.id}`));
    }
  }
  if (activeRule("atividade_vencida")) {
    for (const t of base.tasks) {
      if (t.completed || !t.due_date || new Date(t.due_date) >= today) continue;
      out.push(make("atividade_vencida", "Atividade vencida", "critico", "prazo", t.title, "/tarefas", t.assignee_email, t.assignee_name, `task:${t.id}`));
    }
  }
  if (activeRule("cliente_sem_vendedor")) {
    const semVend = base.clients.filter((c) => !c.salesperson_email);
    if (semVend.length) {
      out.push(make("cliente_sem_vendedor", `${semVend.length} clientes sem vendedor`, "atencao", "risco", `${semVend.length} clientes`, "/clientes", "", "Equipe", "clientes_sem_vendedor"));
    }
  }
  if (activeRule("vendedor_inativo")) {
    const d2 = new Date(today.getTime() - 2 * 86400000);
    for (const v of vendedores) {
      const myTasks = base.tasks.filter((t) => t.assignee_email === v.email);
      const last = myTasks.map((t) => new Date(t.updated_date || t.due_date || 0)).sort((a, b) => b - a)[0];
      if (!last || last < d2) {
        out.push(make("vendedor_inativo", "Vendedor sem atividade por 2 dias úteis", "atencao", "operacional", v.nickname || v.full_name || v.email, "", v.email, v.nickname || v.full_name, `vendedor_inativo:${v.email}`));
      }
    }
  }
  if (activeRule("meta_abaixo_ritmo")) {
    // Alerta de meta abaixo do ritmo é adicionado em computeVendedorMetrics status
  }
  // Remove duplicados internos
  const seen = new Set();
  return out.filter((a) => {
    if (openKeys.has(a.dedup_key) || seen.has(a.dedup_key)) return false;
    seen.add(a.dedup_key);
    return true;
  });
}

// Regras padrão (sementes) — usadas quando não há SalesAlertRule cadastrada.
export const DEFAULT_ALERT_RULES = [
  { rule_type: "lead_sem_contato", label: "Lead sem contato há 48h", category: "contato", priority: "alta", threshold_hours: 48, is_active: true, notify_internal: true },
  { rule_type: "cotacao_sem_apresentacao", label: "Cotação pronta sem apresentação 24h", category: "cotacao", priority: "alta", threshold_hours: 24, is_active: true, notify_internal: true },
  { rule_type: "negociacao_sem_acao", label: "Negociação sem próxima ação 48h", category: "contato", priority: "alta", threshold_hours: 48, is_active: true, notify_internal: true },
  { rule_type: "atividade_vencida", label: "Atividade vencida", category: "prazo", priority: "critico", threshold_hours: 0, is_active: true, notify_internal: true },
  { rule_type: "cotacao_vencendo_hoje", label: "Cotação vence no dia", category: "prazo", priority: "alta", threshold_hours: 0, is_active: true, notify_internal: true },
  { rule_type: "oportunidade_sem_responsavel", label: "Oportunidade sem responsável", category: "risco", priority: "alta", threshold_hours: 0, is_active: true, notify_internal: true },
  { rule_type: "cliente_sem_vendedor", label: "Cliente sem vendedor", category: "risco", priority: "atencao", threshold_hours: 0, is_active: true, notify_internal: true },
  { rule_type: "meta_abaixo_ritmo", label: "Meta abaixo do ritmo necessário", category: "meta", priority: "atencao", threshold_hours: 0, is_active: true, notify_internal: true },
  { rule_type: "vendedor_inativo", label: "Vendedor sem atividade 2 dias", category: "operacional", priority: "atencao", threshold_hours: 48, is_active: true, notify_internal: true },
  { rule_type: "negocio_parado", label: "Negócio estratégico sem movimentação", category: "risco", priority: "alta", threshold_hours: 72, is_active: true, notify_internal: true },
];

export { fmtBRL, safeNum, MONTH_KEY, todayStart, nowISO };