import InsurerBadge from "@/components/shared/InsurerBadge";
const fmt = (v) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InsurerPremiumSummary({ policies }) {
  const totals = {};
  policies.forEach((p) => {
    const insurer = p.insurer || "Não informado";
    if (!totals[insurer]) totals[insurer] = { premium: 0, count: 0 };
    totals[insurer].premium += p.premium || 0;
    totals[insurer].count += 1;
  });
  const totalCount = policies.length;
  const rows = Object.entries(totals)
    .map(([name, v]) => ({ name, premium: v.premium, count: v.count, pct: totalCount > 0 ? Math.round((v.count / totalCount) * 100) : 0 }))
    .sort((a, b) => b.premium - a.premium);

  return (
    <div className="bg-card border border-border rounded-lg p-5">
      <h3 className="text-sm font-heading font-semibold text-foreground mb-5">Prêmio Total por Seguradora</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhuma apólice emitida ainda</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-border">
                <th className="text-left text-[10px] font-medium uppercase tracking-[0.12em] py-2.5">Seguradora</th>
                <th className="text-right text-[10px] font-medium uppercase tracking-[0.12em] py-2.5">Prêmio Total</th>
                <th className="text-right text-[10px] font-medium uppercase tracking-[0.12em] py-2.5">Fechamentos</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-b border-border/60 hover:bg-muted/40 last:border-0">
                  <td className="py-2.5"><InsurerBadge name={r.name} /></td>
                  <td className="py-2.5 text-right text-foreground font-semibold">{fmt(r.premium)}</td>
                  <td className="py-2.5 text-right text-muted-foreground">{r.pct}% · {r.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}