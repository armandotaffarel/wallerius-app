import { useMemo } from "react";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const CLOSED_STAGES = ["closed_won", "closed_lost"];

export default function OverviewBySellerTab({ quotes, tasks, userMap }) {
  const rows = useMemo(() => {
    const map = {};
    const ensure = (email) => {
      if (!email) return null;
      if (!map[email]) map[email] = { email, name: userMap[email] || email, quoteCount: 0, quoteVolume: 0, openTasks: 0, closedTasks: 0, taskTotal: 0 };
      return map[email];
    };

    quotes.forEach((q) => {
      const entry = ensure(q.salesperson_email);
      if (!entry) return;
      entry.quoteCount += 1;
      entry.quoteVolume += q.total_premium || q.premium_estimate || q.net_premium || 0;
    });

    tasks.forEach((t) => {
      const entry = ensure(t.assignee_email);
      if (!entry) return;
      entry.taskTotal += 1;
      if (CLOSED_STAGES.includes(t.stage)) entry.closedTasks += 1;
      else entry.openTasks += 1;
    });

    return Object.values(map).sort((a, b) => b.quoteVolume - a.quoteVolume);
  }, [quotes, tasks, userMap]);

  return (
    <div>
      <h3 className="text-sm font-semibold mb-4">Visão Geral por Vendedor</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhum dado registrado ainda</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                <th className="text-left py-2 px-3">Vendedor</th>
                <th className="text-right py-2 px-3">Cotações</th>
                <th className="text-right py-2 px-3">Volume Total</th>
                <th className="text-right py-2 px-3">Tarefas Abertas</th>
                <th className="text-right py-2 px-3">Tarefas Concluídas</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email} className="border-b border-border/50">
                  <td className="py-2.5 px-3 font-medium text-foreground">{r.name}</td>
                  <td className="py-2.5 px-3 text-right">{r.quoteCount}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-foreground">{fmt(r.quoteVolume)}</td>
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