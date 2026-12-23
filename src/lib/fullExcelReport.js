import * as XLSX from "xlsx";
import { base44 } from "@/api/base44Client";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { createProductionFilter } from "@/lib/productionEligibility";
import { indexMovementsByPolicy, applyMovementsToPolicies } from "@/lib/policyMovementEnricher";
import { afterReset } from "@/lib/reportsDataFilters";
import { QUOTE_STAGE_LABELS } from "@/lib/quoteConversion";

// Relatório completo em Excel: fechamentos, cancelamentos, endossos, comissões,
// cotações e conversão (por vendedor, revenda e seguradora). Usa exatamente as
// mesmas regras dos relatórios do sistema (filtro de produção, movimentações
// pós-emissão e comissão vigente), para que os números do arquivo batam com as telas.

const CANCEL_TYPES = new Set(["cancelamento_solicitado", "cancelamento_inadimplencia"]);
const WON = new Set(["negocio_efetivado"]);
const LOST = new Set(["negocio_perdido", "cancelada"]);

const num = (v) => Number(v || 0);
const r2 = (n) => Math.round(num(n) * 100) / 100;
const dateBR = (iso) => {
  const s = String(iso || "").slice(0, 10);
  if (!s) return "";
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
};

const POLICY_STATUS = {
  active: "Ativa",
  expired: "Vencida",
  cancelled: "Cancelada",
  pending: "Pendente",
  encerrada: "Encerrada",
  reativada: "Reativada",
  cancelada_por_solicitacao: "Cancelada por solicitação",
  cancelada_por_inadimplencia: "Cancelada por inadimplência",
};

const MOVEMENT_TYPE = {
  endosso_aumento: "Endosso de aumento",
  endosso_reducao: "Endosso de redução",
  endosso_restituicao: "Endosso de restituição",
  endosso_sem_alteracao: "Endosso sem alteração",
  alteracao_comissao: "Alteração de comissão",
  cancelamento_solicitado: "Cancelamento por solicitação",
  cancelamento_inadimplencia: "Cancelamento por inadimplência",
  reativacao: "Reativação",
  estorno: "Estorno",
  regularizacao: "Regularização",
  encerramento: "Encerramento",
  renovacao: "Renovação",
  emissao: "Emissão",
};

export async function loadFullReportData() {
  const [policies, quotes, movements, commissions, resellers] = await Promise.all([
    base44.entities.Policy.list("-created_date", 3000),
    base44.entities.Quote.list("-created_date", 2000),
    base44.entities.PolicyMovement.list("-created_date", 3000),
    base44.entities.Commission.list("-created_date", 3000),
    base44.entities.Reseller.list(),
  ]);
  // Apelido do vendedor é complementar: uma falha de permissão não impede o arquivo.
  let users = [];
  try {
    users = await base44.entities.User.list();
  } catch {
    users = [];
  }
  return { policies, quotes, movements, commissions, resellers, users };
}

export function buildFullReport({ policies, quotes, movements, commissions, resellers, users, canSeeCommission }) {
  const activeQuotes = (quotes || []).filter(afterReset);
  const activeMovements = (movements || []).filter(afterReset);
  const activeCommissions = (commissions || []).filter(afterReset);
  const activePolicies = (policies || []).filter(afterReset);

  const quoteById = new Map(activeQuotes.map((q) => [q.id, q]));
  const resellerName = new Map((resellers || []).map((r) => [r.id, r.name]));
  const userName = new Map(
    (users || []).map((u) => [u.email, u.nickname || u.display_name || u.full_name || u.email])
  );

  const sellerName = (email, fallback) => userName.get(email) || fallback || email || "";
  const resellerLabel = (id) => (id ? resellerName.get(id) || id : "");
  const quoteOfPolicy = (p) =>
    quoteById.get(p.quote_id) ||
    (String(p.id).startsWith("quote-") ? quoteById.get(String(p.id).slice(6)) : null);

  // Período do relatório: 01/01 do ano corrente até hoje. Cada aba usa a data
  // de referência do seu próprio evento (fechamento, registro da movimentação
  // ou criação do processo de cotação).
  const now = new Date();
  const periodStart = `${now.getFullYear()}-01-01`;
  const periodEnd = now.toISOString().slice(0, 10);
  const periodLabel = `${dateBR(periodStart)} a ${dateBR(periodEnd)}`;
  const inPeriod = (value) => {
    const d = String(value || "").slice(0, 10);
    return d >= periodStart && d <= periodEnd;
  };

  const countsAsProduction = createProductionFilter(activeMovements, activePolicies);
  const movementsByPolicy = indexMovementsByPolicy(activeMovements);
  const virtualPolicies = activeQuotes.filter((q) => q.status === "negocio_efetivado").map(quoteToPolicyLike);
  const closed = applyMovementsToPolicies([...activePolicies, ...virtualPolicies], movementsByPolicy).filter(
    countsAsProduction
  );
  const policyById = new Map([...activePolicies, ...virtualPolicies].map((p) => [p.id, p]));

  // ---- Fechamentos (negócios efetivados) ----
  const fechamentos = closed
    .filter((p) => inPeriod(p.start_date))
    .map((p) => {
    const q = quoteOfPolicy(p);
    const row = {
      "Processo": q?.process_number || p.process_number || "",
      "Apólice": p.policy_number || "",
      "Segurado": p.client_name || q?.client_name || "",
      "CPF/CNPJ": q?.client_cpf_cnpj || "",
      "Seguradora": p.insurer || "",
      "Ramo": p.insurance_line || "",
      "Prêmio Total": r2(p.premium),
      "Prêmio Líquido": r2(p.net_premium),
      "Comissão (%)": r2(p.commission_rate),
    };
    if (canSeeCommission) row["Comissão (R$)"] = r2(p.commission_value);
    Object.assign(row, {
      "Vendedor": sellerName(p.salesperson_email, p.salesperson_name),
      "Revenda": resellerLabel(p.reseller_id),
      "Início da Vigência": dateBR(p.start_date),
      "Fim da Vigência": dateBR(p.end_date),
      "Data do Fechamento": dateBR(q?.effectuated_at || p.created_date),
      "Status": POLICY_STATUS[p.status] || p.status || "",
    });
    return row;
  });

  // ---- Cancelamentos ----
  const cancelamentos = activeMovements
    .filter((m) => CANCEL_TYPES.has(m.type) && !m.is_canceled && inPeriod(m.record_date || m.created_date))
    .map((m) => {
      const p = policyById.get(m.policy_id);
      return {
        "Apólice": m.policy_number || p?.policy_number || "",
        "Processo": m.process_number || "",
        "Segurado": m.client_name || p?.client_name || "",
        "Seguradora": m.insurer || p?.insurer || "",
        "Ramo": m.insurance_line || p?.insurance_line || "",
        "Tipo": MOVEMENT_TYPE[m.type] || m.type,
        "Motivo": m.reason || "",
        "Data do Registro": dateBR(m.record_date),
        "Prêmio Original": r2(p?.premium),
        "Prêmio Cancelado": r2(Math.abs(num(m.premium_delta)) || num(m.amount)),
        "Comissão Retida": r2(m.commission_retained),
        "Comissão Devolvida": r2(m.commission_returned),
        "Parcelas Pagas": num(m.cancel_paid_installments),
        "Total de Parcelas": num(m.cancel_total_installments),
        "Vendedor": sellerName(m.salesperson_email || p?.salesperson_email, m.salesperson_name || p?.salesperson_name),
        "Revenda": resellerLabel(m.reseller_id || p?.reseller_id),
        "Registrado por": m.user_name || "",
      };
    });

  // ---- Endossos e demais movimentações pós-emissão ----
  const endossos = activeMovements
    .filter((m) => !CANCEL_TYPES.has(m.type) && m.type !== "emissao" && inPeriod(m.record_date || m.created_date))
    .map((m) => {
      const p = policyById.get(m.policy_id);
      return {
        "Apólice": m.policy_number || p?.policy_number || "",
        "Processo do Endosso": m.endorsement_process_number || "",
        "Processo de Cotação": m.process_number || "",
        "Nº do Endosso": m.endorsement_number || "",
        "Segurado": m.client_name || p?.client_name || "",
        "Seguradora": m.insurer || p?.insurer || "",
        "Ramo": m.insurance_line || p?.insurance_line || "",
        "Tipo": MOVEMENT_TYPE[m.type] || m.type,
        "Tipo (seguradora)": m.endorsement_type || "",
        "Data do Registro": dateBR(m.record_date),
        "Início do Efeito": dateBR(m.effect_date),
        "Variação de Prêmio": r2(m.premium_delta),
        "Variação de Comissão": canSeeCommission ? r2(m.commission_delta) : "",
        "Motivo": m.reason || "",
        "Vendedor": sellerName(m.salesperson_email || p?.salesperson_email, m.salesperson_name || p?.salesperson_name),
        "Revenda": resellerLabel(m.reseller_id || p?.reseller_id),
        "Registrado por": m.user_name || "",
      };
    });

  // ---- Análise das movimentações realizadas no período (01/01 do ano até hoje) ----
  const periodMovements = activeMovements.filter((m) => {
    if (m.is_canceled || m.type === "emissao") return false;
    const d = String(m.record_date || m.created_date || "").slice(0, 10);
    return d >= periodStart && d <= periodEnd;
  });

  // Acumula quantidade, prêmio adicionado/reduzido e variação de comissão.
  const accumulate = (rows, keyOf) => {
    const map = new Map();
    periodMovements.forEach((m) => {
      const key = keyOf(m);
      const entry = map.get(key) || { qtd: 0, add: 0, red: 0, com: 0 };
      const delta = num(m.premium_delta);
      entry.qtd += 1;
      if (delta >= 0) entry.add += delta;
      else entry.red += Math.abs(delta);
      entry.com += num(m.commission_delta);
      map.set(key, entry);
    });
    return [...map.entries()].map(([key, e]) => ({
      [rows.label]: key,
      "Movimentações": e.qtd,
      "Prêmio Adicionado": r2(e.add),
      "Prêmio Reduzido": r2(e.red),
      "Variação Líquida de Prêmio": r2(e.add - e.red),
      ...(canSeeCommission ? { "Variação de Comissão": r2(e.com) } : {}),
    }));
  };

  const movPorTipo = accumulate(
    { label: "Tipo de Movimentação" },
    (m) => MOVEMENT_TYPE[m.type] || m.type || "Outros"
  ).sort((a, b) => b["Movimentações"] - a["Movimentações"]);

  const movPorMes = periodMovements.length
    ? accumulate({ label: "Mês" }, (m) => {
        const d = String(m.record_date || m.created_date || "").slice(0, 10);
        return `${d.slice(5, 7)}/${d.slice(0, 4)}`;
      }).sort((a, b) => {
        const [ma, ya] = a["Mês"].split("/");
        const [mb, yb] = b["Mês"].split("/");
        return `${ya}${ma}`.localeCompare(`${yb}${mb}`);
      })
    : [];

  // ---- Comissões (valores monetários somente para o master) ----
  const comissoes = canSeeCommission
    ? activeCommissions.filter((c) => inPeriod(c.created_date || c.payment_date)).map((c) => ({
        "Apólice": c.policy_number || "",
        "Segurado": c.client_name || "",
        "Seguradora": c.insurer || "",
        "Ramo": c.insurance_line || "",
        "Prêmio": r2(c.premium),
        "Taxa (%)": r2(c.commission_rate),
        "Comissão Bruta": r2(c.gross_commission),
        "Impostos": r2(c.tax_value),
        "Comissão Líquida": r2(c.commission_value),
        "Comissão da Revenda": r2(c.reseller_commission),
        "Status": c.status || "",
        "Mês de Referência": c.month_reference || "",
        "Pagamento": dateBR(c.payment_date),
        "Vendedor": sellerName(c.salesperson_email, ""),
        "Revenda": resellerLabel(c.reseller_id),
      }))
    : [];

  // ---- Cotações ----
  const periodQuotes = activeQuotes.filter((q) => inPeriod(q.created_date));
  const cotacoes = periodQuotes.map((q) => ({
    "Processo": q.process_number || "",
    "Origem": q.origem === "renovacao_carteira" ? "Renovação de carteira" : "Novo negócio",
    "Endosso": q.is_endosso ? "Sim" : "Não",
    "Segurado": q.client_name || "",
    "CPF/CNPJ": q.client_cpf_cnpj || "",
    "Ramo": q.type || "",
    "Seguradora": q.closed_insurer || q.insurer || "",
    "Status": QUOTE_STAGE_LABELS[q.status] || q.status || "",
    "Prêmio Estimado": r2(q.premium_estimate),
    "Prêmio Líquido": r2(q.net_premium),
    "Prêmio Total": r2(q.total_premium),
    "Vendedor": sellerName(q.salesperson_email, q.salesperson_name),
    "Revenda": resellerLabel(q.reseller_id),
    "Operador": sellerName(q.operator_email, q.operator_name),
    "Criado em": dateBR(q.created_date),
    "Efetivado em": dateBR(q.effectuated_at),
    "Motivo da Perda": q.lost_reason || "",
  }));

  // ---- Conversão ----
  const conversionRows = (groupBy, label) => {
    const map = new Map();
    periodQuotes
      .filter((q) => !q.is_endosso && q.status !== "endosso_registrado")
      .forEach((q) => {
        const key = groupBy(q) || "Sem identificação";
        const entry = map.get(key) || { total: 0, won: 0, lost: 0, open: 0, premium: 0 };
        entry.total += 1;
        if (WON.has(q.status)) {
          entry.won += 1;
          entry.premium += num(q.total_premium) || num(q.net_premium);
        } else if (LOST.has(q.status)) {
          entry.lost += 1;
        } else {
          entry.open += 1;
        }
        map.set(key, entry);
      });
    return [...map.entries()]
      .map(([name, e]) => ({
        [label]: name,
        "Cotações": e.total,
        "Fechadas": e.won,
        "Perdidas": e.lost,
        "Em Andamento": e.open,
        "Taxa de Conversão (%)": e.total ? Math.round((e.won / e.total) * 1000) / 10 : 0,
        "Prêmio Fechado": r2(e.premium),
      }))
      .sort((a, b) => b["Cotações"] - a["Cotações"]);
  };

  const conversaoVendedor = conversionRows(
    (q) => sellerName(q.salesperson_email, q.salesperson_name),
    "Vendedor"
  );
  const conversaoRevenda = conversionRows((q) => resellerLabel(q.reseller_id), "Revenda");
  const conversaoSeguradora = conversionRows((q) => q.closed_insurer || q.insurer, "Seguradora");
  const conversaoRamo = conversionRows((q) => q.type, "Ramo");

  // ---- Resumo ----
  const totalPremium = closed.reduce((s, p) => s + num(p.premium), 0);
  const totalNet = closed.reduce((s, p) => s + num(p.net_premium), 0);
  const totalCommission = closed.reduce((s, p) => s + num(p.commission_value), 0);
  const cancelPremium = cancelamentos.reduce((s, r) => s + r["Prêmio Cancelado"], 0);
  const cancelCommission = cancelamentos.reduce((s, r) => s + r["Comissão Devolvida"], 0);
  const endossoDelta = endossos.reduce((s, r) => s + num(r["Variação de Prêmio"]), 0);
  const quotesForConversion = periodQuotes.filter((q) => !q.is_endosso && q.status !== "endosso_registrado");
  const wonCount = quotesForConversion.filter((q) => WON.has(q.status)).length;

  const resumo = [
    { "Indicador": "Gerado em", "Valor": new Date().toLocaleString("pt-BR") },
    { "Indicador": "Período do relatório", "Valor": periodLabel },
    { "Indicador": "Critério dos fechamentos", "Valor": "Início de vigência dentro do período" },
    { "Indicador": "Fechamentos por início de vigência", "Valor": closed.length },
    { "Indicador": "Prêmio total fechado", "Valor": r2(totalPremium) },
    { "Indicador": "Prêmio líquido fechado", "Valor": r2(totalNet) },
  ];
  if (canSeeCommission) {
    resumo.push({ "Indicador": "Comissão gerada nos fechamentos", "Valor": r2(totalCommission) });
  }
  resumo.push(
    { "Indicador": "Cancelamentos registrados", "Valor": cancelamentos.length },
    { "Indicador": "Prêmio cancelado", "Valor": r2(cancelPremium) },
    { "Indicador": "Comissão devolvida em cancelamentos", "Valor": r2(cancelCommission) },
    { "Indicador": "Endossos e movimentações", "Valor": endossos.length },
    { "Indicador": "Variação de prêmio por endossos", "Valor": r2(endossoDelta) },
    { "Indicador": `Movimentações realizadas (${periodLabel})`, "Valor": periodMovements.length },
    { "Indicador": "Cotações no sistema", "Valor": quotesForConversion.length },
    { "Indicador": "Cotações fechadas", "Valor": wonCount },
    {
      "Indicador": "Taxa de conversão",
      "Valor": quotesForConversion.length
        ? `${Math.round((wonCount / quotesForConversion.length) * 1000) / 10}%`
        : "—",
    }
  );

  const sheets = [
    { name: "Resumo", rows: resumo },
    { name: "Fechamentos", rows: fechamentos },
    { name: "Cancelamentos", rows: cancelamentos },
    { name: "Endossos", rows: endossos },
    { name: `Mov. por Tipo ${now.getFullYear()}`, rows: movPorTipo },
    { name: `Mov. por Mês ${now.getFullYear()}`, rows: movPorMes },
    { name: "Cotações", rows: cotacoes },
    { name: "Conversão por Vendedor", rows: conversaoVendedor },
    { name: "Conversão por Revenda", rows: conversaoRevenda },
    { name: "Conversão por Seguradora", rows: conversaoSeguradora },
    { name: "Conversão por Ramo", rows: conversaoRamo },
  ];
  if (canSeeCommission) sheets.splice(4, 0, { name: "Comissões", rows: comissoes });

  return sheets;
}

export function exportFullReport(sheets, filename) {
  const workbook = XLSX.utils.book_new();
  sheets.forEach(({ name, rows }) => {
    const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ "Aviso": "Sem registros no momento" }]);
    XLSX.utils.book_append_sheet(workbook, sheet, name.slice(0, 31));
  });
  XLSX.writeFile(workbook, filename);
}