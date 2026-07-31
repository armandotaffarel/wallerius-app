import { useMemo } from "react";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const CLOSED_STAGES = ["closed_won", "closed_lost"];

export default function OverviewBySellerTab({ quotes, tasks, userMap, policies = [], periodLabel }) {
  const rows = useMemo(() => {
    const map = {};
    // Agrupa por nome individual do vendedor quando disponível (fallback para o e-mail),
    // pois algumas apólices importadas usam um e-mail genérico de revenda mas guardam o
    // nome real do vendedor em salesperson_name/assignee_name.
    const ensure = (email, name) => {
      const key = (name && name.trim()) ? name.trim().toLowerCase() : email;
      if (!key) return null;
      if (!map[key]) map[key] = { email, name: (email && userMap[email]) || name || email, quoteCount: 0, quoteVolume: 0, openTasks: 0, closedTasks: 0, taskTotal: 0, dealsCount: 0, dealsVolume: 0, dealsCommission: 0 };
      return map[key];
    };

    quotes.forEach((q) => {
      const entry = ensure(q.salesperson_email, q.salesperson_name);
      if (!entry) return;
      entry.quoteCount += 1;
      entry.quoteVolume += q.total_premium || q.premium_estimate || q.net_premium || 0;
    });

    tasks.forEach((t) => {
      const entry = ensure(t.assignee_email, t.assignee_name);
      if (!entry) return;
      entry.taskTotal += 1;
      if (CLOSED_STAGES.includes(t.stage)) entry.closedTasks += 1;
      else entry.openTasks += 1;
    });

    // Negócios fechados: apólices registradas (fluxo do sistema + importações via Excel)
    policies.forEach((p) => {
      const entry = ensure(p.salesperson_email, p.salesperson_name);
      if (!entry) return;
      const netPremium = p.net_premium || p.premium || 0;
      entry.dealsCount += 1;
      entry.dealsVolume += netPremium;
      entry.dealsCommission += netPremium * ((p.commission_rate || 0) / 100);
    });

    return Object.values(map).sort((a, b) => b.dealsVolume - a.dealsVolume);
  }, [quotes, tasks, userMap, policies]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold">Visão Geral por Vendedor</h3>
        {periodLabel && <span className="text-xs text-muted-foreground">Fechamentos e comissões: {periodLabel}</span>}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhum dado registrado no período</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                <th className="text-left py-2 px-3">Vendedor</th>
                <th className="text-right py-2 px-3">Cotações</th>
                <th className="text-right py-2 px-3">Negócios Fechados</th>
                <th className="text-right py-2 px-3">Volume Fechado</th>
                <th className="text-right py-2 px-3">Comissão Calculada</th>
                <th className="text-right py-2 px-3">Tarefas Abertas</th>
                <th className="text-right py-2 px-3">Tarefas Concluídas</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email} className="border-b border-border/50">
                  <td className="py-2.5 px-3 font-medium text-foreground">{r.name}</td>
                  <td className="py-2.5 px-3 text-right">{r.quoteCount}</td>
                  <td className="py-2.5 px-3 text-right">{r.dealsCount}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-foreground">{fmt(r.dealsVolume)}</td>
                  <td className="py-2.5 px-3 text-right text-secondary">{fmt(r.dealsCommission)}</td>
                  <td className="py-2.5 px-3 text-right">{r.openTasks}</td>
                  <td className="py-2.5 px-3 text-right text-secondary">{r.closedTasks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}