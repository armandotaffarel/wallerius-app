import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function CommissionsReportTab({ commissions, resellers = [] }) {
  // Group by month_reference (YYYY-MM)
  const byMonth = {};
  commissions.forEach((c) => {
    const key = c.month_reference || "Sem mês";
    byMonth[key] = (byMonth[key] || 0) + (c.commission_value || 0);
  });
  const monthlyData = Object.entries(byMonth)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, value]) => ({ month, value }));

  // Group by salesperson_email
  const bySalesperson = {};
  commissions.forEach((c) => {
    const key = c.salesperson_email || "Não atribuído";
    bySalesperson[key] = (bySalesperson[key] || 0) + (c.commission_value || 0);
  });
  const salespersonData = Object.entries(bySalesperson)
    .sort((a, b) => b[1] - a[1])
    .map(([email, value]) => ({ email, value }));

  // Group by reseller_id
  const byReseller = {};
  commissions.forEach((c) => {
    const key = c.reseller_id || "Não atribuído";
    byReseller[key] = (byReseller[key] || 0) + (c.commission_value || 0);
  });
  const resellerData = Object.entries(byReseller)
    .sort((a, b) => b[1] - a[1])
    .map(([id, value]) => ({ name: resellers.find((r) => r.id === id)?.name || "Não atribuído", value }));

  const total = commissions.reduce((s, c) => s + (c.commission_value || 0), 0);

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold">Comissões por Mês</h3>
          <span className="text-xs text-muted-foreground">Total: {fmt(total)}</span>
        </div>
        {monthlyData.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhuma comissão registrada ainda</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 35% 18%)" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip
                formatter={(v) => [fmt(v), "Comissão"]}
                contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }}
              />
              <Bar dataKey="value" name="Comissão" fill="hsl(116 47% 52%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-4">Comissões por Revenda</h3>
        {resellerData.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhuma comissão registrada ainda</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="text-left py-2 px-3">Revenda</th>
                  <th className="text-right py-2 px-3">Comissão Total</th>
                </tr>
              </thead>
              <tbody>
                {resellerData.map((r) => (
                  <tr key={r.name} className="border-b border-border/50">
                    <td className="py-2.5 px-3">{r.name}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-foreground">{fmt(r.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-4">Comissões por Vendedor</h3>
        {salespersonData.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhuma comissão registrada ainda</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="text-left py-2 px-3">Vendedor</th>
                  <th className="text-right py-2 px-3">Comissão Total</th>
                </tr>
              </thead>
              <tbody>
                {salespersonData.map((s) => (
                  <tr key={s.email} className="border-b border-border/50">
                    <td className="py-2.5 px-3">{s.email}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-foreground">{fmt(s.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}