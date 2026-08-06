import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { policyCommissionValue, policyMonthKey } from "@/lib/commissionCalc";

export default function CommissionsBySalespersonPanel({ policies = [] }) {
  const salespeople = useMemo(() => {
    const set = new Set(policies.map(p => p.salesperson_email).filter(Boolean));
    return Array.from(set).sort();
  }, [policies]);

  const [selected, setSelected] = useState("all");

  const fmt = v => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const rows = useMemo(() => {
    const filtered = selected === "all" ? policies : policies.filter(p => p.salesperson_email === selected);
    const byMonth = {};
    filtered.forEach(p => {
      const key = policyMonthKey(p) || "Sem mês";
      byMonth[key] = (byMonth[key] || 0) + policyCommissionValue(p);
    });
    return Object.entries(byMonth)
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [policies, selected]);

  const grandTotal = rows.reduce((s, r) => s + r.total, 0);

  return (
    <div className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-heading font-semibold text-foreground">Comissões por Mês e Vendedor</h3>
        </div>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger className="w-48 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os vendedores</SelectItem>
            {salespeople.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-12">Nenhuma comissão registrada para este filtro</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-[10px] font-medium text-muted-foreground uppercase tracking-[0.12em] px-2 py-2">Mês de Referência</th>
                <th className="text-right text-[10px] font-medium text-muted-foreground uppercase tracking-[0.12em] px-2 py-2">Total de Comissão</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.month} className="border-b border-border/60 hover:bg-muted/40">
                  <td className="px-2 py-2.5 text-sm text-foreground">{r.month}</td>
                  <td className="px-2 py-2.5 text-sm font-semibold text-secondary text-right">{fmt(r.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="px-2 py-2.5 text-xs font-semibold text-foreground">Total geral</td>
                <td className="px-2 py-2.5 text-sm font-bold text-foreground text-right">{fmt(grandTotal)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}