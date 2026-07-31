// Processos de cotação fechados diretamente (status "negocio_efetivado") não passam pela
// emissão formal de apólice, então nunca geram um registro em Policy — sem isso, esses negócios
// fechados nunca eram contabilizados nos dashboards e relatórios. Esta função os converte para o
// mesmo formato usado pelas apólices para entrar nos mesmos totais e gráficos.
// "start_date" aqui representa a data do fechamento (effectuated_at), não a vigência do seguro
// (closing_coverage_start) — relatórios de produção/fechamento devem se basear em quando o negócio
// foi efetivado, e não em quando a apólice passa a vigorar.
export function quoteToPolicyLike(q) {
  return {
    id: `quote-${q.id}`,
    policy_number: q.process_number,
    insurer: q.closed_insurer || q.insurer,
    insurance_line: q.type,
    premium: q.total_premium || q.net_premium || 0,
    net_premium: q.net_premium || 0,
    start_date: q.effectuated_at || q.updated_date,
    coverage_start: q.closing_coverage_start || "",
    end_date: "",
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
  };
}