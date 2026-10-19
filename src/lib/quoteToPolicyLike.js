// Processos de cotação fechados diretamente (status "negocio_efetivado") não passam pela
// emissão formal de apólice, então nunca geram um registro em Policy — sem isso, esses negócios
// fechados nunca eram contabilizados nos dashboards e relatórios. Esta função os converte para o
// mesmo formato usado pelas apólices para entrar nos mesmos totais e gráficos.
// "start_date" aqui representa o início da vigência do seguro (closing_coverage_start), igual
// ao campo start_date das apólices — todas as métricas (relatórios, dashboards, agrupamentos
// mensais) sempre usam o início da vigência, nunca a data de fechamento.
export function quoteToPolicyLike(q) {
  // Ajustes manuais feitos na aba Apólices (transmission_data.policy_adjustments)
  // sobrescrevem os dados do fechamento — exceto campos vazios, que não podem
  // apagar a seguradora/ramo originais (closed_insurer/type) do registro virtual.
  const _pa = q.transmission_data?.policy_adjustments || {};
  const pa = { ..._pa };
  if (!pa.insurer) delete pa.insurer;
  if (!pa.insurance_line) delete pa.insurance_line;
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
    preposto_id: q.preposto_id,
    preposto_email: q.preposto_email,
    preposto1_vendedor_email: q.preposto1_vendedor_email,
    preposto2_vendedor_email: q.preposto2_vendedor_email,
    status: "active",
    commission_rate: q.commission_rate_worked || 0,
    commission_value: q.worked_commission || 0,
    documents: [],
    created_date: q.effectuated_at || q.created_date,
    ...pa,
    id: `quote-${q.id}`,
    quote_id: q.id,
    process_number: q.process_number,
    installments_count: q.installments_count || q.closing?.installments_count,
  };
}