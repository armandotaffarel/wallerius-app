import { useMemo } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportToCsv } from "@/lib/exportCsv";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ImportedNegotiationsReportTab({ policies, resellers }) {
  const resellerName = (id) => resellers.find((r) => r.id === id)?.name || "Sem preposto";

  const rows = useMemo(() => {
    const imported = policies.filter((p) => (p.policy_number || "").startsWith("HIST-"));
    const totals = {};
    imported.forEach((p) => {
      const key = p.reseller_id || "sem_preposto";
      if (!totals[key]) totals[key] = { count: 0, premium: 0, commission: 0 };
      totals[key].count += 1;
      totals[key].premium += p.premium || 0;
      totals[key].commission += (p.premium || 0) * ((p.commission_rate || 0) / 100);
    });
    return Object.entries(totals)
      .map(([id, t]) => ({ id, name: id === "sem_preposto" ? "Sem preposto" : resellerName(id), ...t }))
      .sort((a, b) => b.premium - a.premium);
  }, [policies, resellers]);

  const totalCount = rows.reduce((s, r) => s + r.count, 0);
  const totalPremium = rows.reduce((s, r) => s + r.premium, 0);
  const totalCommission = rows.reduce((s, r) => s + r.commission, 0);

  const handleExport = () => {
    const data = rows.map((r) => ({
      "Preposto": r.name,
      "Negociações": r.count,
      "Prêmio Total": r.premium,
      "Comissão Total": r.commission,
    }));
    exportToCsv(`negociacoes_importadas_${new Date().toISOString().slice(0, 10)}.csv`, data);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold">Negociações Importadas por Preposto</h3>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={rows.length === 0}>
          <Download className="h-4 w-4 mr-2" />Exportar
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhuma negociação importada registrada</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                <th className="text-left py-2 px-3">Preposto</th>
                <th className="text-right py-2 px-3">Negociações</th>
                <th className="text-right py-2 px-3">Prêmio Total</th>
                <th className="text-right py-2 px-3">Comissão Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border/50">
                  <td className="py-2.5 px-3">{r.name}</td>
                  <td className="py-2.5 px-3 text-right">{r.count}</td>
                  <td className="py-2.5 px-3 text-right">{fmt(r.premium)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-foreground">{fmt(r.commission)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border font-semibold text-foreground">
                <td className="py-2.5 px-3">Total</td>
                <td className="py-2.5 px-3 text-right">{totalCount}</td>
                <td className="py-2.5 px-3 text-right">{fmt(totalPremium)}</td>
                <td className="py-2.5 px-3 text-right">{fmt(totalCommission)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}