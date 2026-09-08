import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportToCsv } from "@/lib/exportCsv";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("pt-BR") : "-");

// Comissão sempre calculada como Prêmio Líquido x % de Comissão do negócio
const dealCommission = (p) => {
  const netPremium = p.net_premium || p.premium || 0;
  return netPremium * ((p.commission_rate || 0) / 100);
};

export default function CommissionsReportTab({ policies = [], resellers = [], periodLabel }) {
  const resellerName = (id) => resellers.find((r) => r.id === id)?.name || "Não atribuído";

  const deals = useMemo(() => policies.map((p) => ({
    id: p.id,
    client_name: p.client_name,
    insurer: p.insurer,
    net_premium: p.net_premium || p.premium || 0,
    commission_rate: p.commission_rate || 0,
    // Comissão vigente (já líquida de endossos/cancelamentos/estornos) quando a
    // apólice possui movimentações; senão recalcula pela fórmula padrão.
    commission_value: p._has_movements ? Number(p.commission_value || 0) : dealCommission(p),
    is_cancelada: p._has_movements && ["cancelada_por_solicitacao", "cancelada_por_inadimplencia", "encerrada"].includes(p.status),
    salesperson: p.salesperson_name || p.salesperson_email || "Não atribuído",
    reseller_id: p.reseller_id,
    start_date: p.start_date,
    month: p.start_date ? p.start_date.slice(0, 7) : "Sem mês",
  })), [policies]);

  const total = deals.reduce((s, d) => s + d.commission_value, 0);
  const totalPremium = deals.reduce((s, d) => s + d.net_premium, 0);
  const avgPerDeal = deals.length > 0 ? total / deals.length : 0;

  const monthlyData = useMemo(() => {
    const byMonth = {};
    deals.forEach((d) => { byMonth[d.month] = (byMonth[d.month] || 0) + d.commission_value; });
    return Object.entries(byMonth).sort((a, b) => a[0].localeCompare(b[0])).map(([month, value]) => ({ month, value }));
  }, [deals]);

  const resellerData = useMemo(() => {
    const byReseller = {};
    deals.forEach((d) => { byReseller[d.reseller_id || "sem"] = (byReseller[d.reseller_id || "sem"] || 0) + d.commission_value; });
    return Object.entries(byReseller).sort((a, b) => b[1] - a[1]).map(([id, value]) => ({ name: id === "sem" ? "Não atribuído" : resellerName(id), value }));
  }, [deals, resellers]);

  const salespersonData = useMemo(() => {
    const bySales = {};
    deals.forEach((d) => { bySales[d.salesperson] = (bySales[d.salesperson] || 0) + d.commission_value; });
    return Object.entries(bySales).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
  }, [deals]);

  const handleExport = () => {
    const rows = deals.map((d) => ({
      "Cliente": d.client_name,
      "Seguradora": d.insurer,
      "Vendedor": d.salesperson,
      "Prêmio Líquido": d.net_premium,
      "% Comissão": d.commission_rate,
      "Valor Comissão": d.commission_value,
      "Data": d.start_date || "",
    }));
    exportToCsv(`comissoes_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="space-y-8">
      {periodLabel && <p className="text-xs text-muted-foreground -mb-4">Filtrado pelo período: {periodLabel}</p>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Prêmio Líquido Total", value: fmt(totalPremium) },
          { label: "Comissão Total", value: fmt(total) },
          { label: "Negócios Fechados", value: deals.length },
          { label: "Comissão Média / Negócio", value: fmt(avgPerDeal) },
        ].map((k) => (
          <div key={k.label} className="bg-muted/30 border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground">{k.label}</p>
            <p className="text-lg font-heading font-bold text-foreground mt-1">{k.value}</p>
          </div>
        ))}
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold">Comissões por Mês</h3>
          <span className="text-xs text-muted-foreground">Total: {fmt(total)}</span>
        </div>
        {monthlyData.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhum negócio fechado registrado ainda</p>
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
          <p className="text-sm text-muted-foreground text-center py-8">Nenhum negócio fechado registrado ainda</p>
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
          <p className="text-sm text-muted-foreground text-center py-8">Nenhum negócio fechado registrado ainda</p>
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
                  <tr key={s.name} className="border-b border-border/50">
                    <td className="py-2.5 px-3">{s.name}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-foreground">{fmt(s.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold">Detalhamento por Negócio Fechado</h3>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={deals.length === 0}>
            <Download className="h-4 w-4 mr-2" />Exportar
          </Button>
        </div>
        {deals.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhum negócio fechado registrado ainda</p>
        ) : (
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="text-left py-2 px-3">Cliente</th>
                  <th className="text-left py-2 px-3">Seguradora</th>
                  <th className="text-left py-2 px-3">Vendedor</th>
                  <th className="text-left py-2 px-3">Data</th>
                  <th className="text-right py-2 px-3">Prêmio Líquido</th>
                  <th className="text-right py-2 px-3">% Comissão</th>
                  <th className="text-right py-2 px-3">Valor Comissão</th>
                </tr>
              </thead>
              <tbody>
                {deals
                  .slice()
                  .sort((a, b) => (b.start_date || "").localeCompare(a.start_date || ""))
                  .map((d) => (
                    <tr key={d.id} className="border-b border-border/50">
                      <td className="py-2.5 px-3">{d.client_name}</td>
                      <td className="py-2.5 px-3">{d.insurer}</td>
                      <td className="py-2.5 px-3">{d.salesperson}</td>
                      <td className="py-2.5 px-3">{fmtDate(d.start_date)}</td>
                      <td className="py-2.5 px-3 text-right">{fmt(d.net_premium)}</td>
                      <td className="py-2.5 px-3 text-right">{d.commission_rate}%</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-foreground">{fmt(d.commission_value)}</td>
                    </tr>
                  ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold text-foreground">
                  <td className="py-2.5 px-3" colSpan={4}>Total</td>
                  <td className="py-2.5 px-3 text-right">{fmt(totalPremium)}</td>
                  <td className="py-2.5 px-3 text-right"></td>
                  <td className="py-2.5 px-3 text-right">{fmt(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}