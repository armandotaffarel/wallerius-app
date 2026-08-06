// Paleta dourada/silver/cobre — Executivo Escuro Premium.
const COLORS = ["#c5a059", "#a0a0a0", "#7a5c2d", "#d8d4cc", "#3a3a3a", "#8b7242", "#5a5d65", "#9b8154"];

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
    <div className="bg-[#1a1d21] border border-[#2c3035] rounded-lg p-5">
      <h3 className="text-sm font-heading font-semibold text-white mb-5">Fechamentos por Seguradora</h3>
      {data.length === 0 ? (
        <p className="text-xs text-[#6e7177] text-center py-8">Nenhuma apólice emitida ainda</p>
      ) : (
        <div className="space-y-3">
          {data.map((d) => (
            <div key={d.name} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ background: d.color }} />
                  <span className="text-[#d8d4cc] font-medium truncate">{d.name}</span>
                </div>
                <span className="text-[#6e7177] shrink-0">{d.pct}% · {d.count}</span>
              </div>
              <div className="h-1 bg-[#121418] border border-[#2c3035] rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${d.pct}%`, background: d.color }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}