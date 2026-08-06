// Paleta padrão do sistema (tokens chart-1..5 + variações).
const COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#64748b"];

export default function InsurerDistribution({ policies }) {
  const totals = {};
  policies.forEach((p) => {
    const insurer = p.insurer || "Não informado";
    totals[insurer] = (totals[insurer] || 0) + 1;
  });
  const total = Object.values(totals).reduce((s, v) => s + v, 0);
  const data = Object.entries(totals)
    .map(([name, count], i) => ({ name, count, pct: total > 0 ? Math.round((count / total) * 100) : 0, color: COLORS[i % COLORS.length] }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="bg-card border border-border rounded-lg p-5">
      <h3 className="text-sm font-heading font-semibold text-foreground mb-5">Fechamentos por Seguradora</h3>
      {data.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhuma apólice emitida ainda</p>
      ) : (
        <div className="space-y-3">
          {data.map((d) => (
            <div key={d.name} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ background: d.color }} />
                  <span className="text-foreground font-medium truncate">{d.name}</span>
                </div>
                <span className="text-muted-foreground shrink-0">{d.pct}% · {d.count}</span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${d.pct}%`, background: d.color }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}