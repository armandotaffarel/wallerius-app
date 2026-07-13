const COLORS = ["#1B3FA0", "#4DB848", "#F59E0B", "#8B5CF6", "#64748B", "#EC4899", "#06B6D4", "#EF4444"];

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
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">Fechamentos por Seguradora</h3>
      {data.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-6">Nenhuma apólice emitida ainda</p>
      ) : (
        <div className="space-y-2.5">
          {data.map((d) => (
            <div key={d.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                  <span className="text-foreground font-medium">{d.name}</span>
                </div>
                <span className="text-muted-foreground">{d.pct}% ({d.count})</span>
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