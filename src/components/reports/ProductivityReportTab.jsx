import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { exportToCsv } from "@/lib/exportCsv";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ProductivityReportTab({ quotes }) {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const closedThisMonth = useMemo(() => {
    return quotes.filter((q) => q.negotiation_closed_at && q.negotiation_closed_at.slice(0, 7) === monthKey);
  }, [quotes, monthKey]);

  const bySalesperson = useMemo(() => {
    const map = {};
    closedThisMonth.forEach((q) => {
      const key = q.salesperson_name || q.salesperson_email || "Não atribuído";
      if (!map[key]) map[key] = { name: key, count: 0, volume: 0 };
      map[key].count += 1;
      map[key].volume += q.total_premium || q.net_premium || 0;
    });
    return Object.values(map).sort((a, b) => b.volume - a.volume);
  }, [closedThisMonth]);

  const totalCount = closedThisMonth.length;
  const totalVolume = bySalesperson.reduce((s, r) => s + r.volume, 0);

  const handleExport = () => {
    const rows = bySalesperson.map((r) => ({
      "Vendedor": r.name,
      "Cotações Fechadas": r.count,
      "Volume Total": r.volume,
    }));
    exportToCsv(`produtividade_${monthKey}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Produtividade do Mês Atual</h3>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={bySalesperson.length === 0}>
          <Download className="h-4 w-4 mr-2" /> Exportar
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-muted/20 border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Cotações Fechadas no Mês</p>
          <p className="text-xl font-heading font-bold text-foreground mt-1">{totalCount}</p>
        </div>
        <div className="bg-muted/20 border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Volume Total Gerado</p>
          <p className="text-xl font-heading font-bold text-foreground mt-1">{fmt(totalVolume)}</p>
        </div>
      </div>

      {bySalesperson.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhuma cotação fechada este mês</p>
      ) : (
        <>
          <div>
            <h4 className="text-sm font-semibold mb-3">Volume por Vendedor</h4>
            <ResponsiveContainer width="100%" height={Math.max(200, bySalesperson.length * 40)}>
              <BarChart data={bySalesperson} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$ ${v / 1000}k`} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "hsl(215 20% 65%)" }} axisLine={false} tickLine={false} width={140} />
                <Tooltip formatter={(v) => [fmt(v), "Volume"]} contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="volume" fill="hsl(225 72% 37%)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="text-left py-2 px-3">Vendedor</th>
                  <th className="text-right py-2 px-3">Cotações Fechadas</th>
                  <th className="text-right py-2 px-3">Volume Total</th>
                </tr>
              </thead>
              <tbody>
                {bySalesperson.map((r) => (
                  <tr key={r.name} className="border-b border-border/50">
                    <td className="py-2.5 px-3">{r.name}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-foreground">{r.count}</td>
                    <td className="py-2.5 px-3 text-right">{fmt(r.volume)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}