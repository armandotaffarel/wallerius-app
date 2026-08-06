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
    <div className="bg-[#1a1d21] border border-[#2c3035] rounded-lg p-5">
      <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#c5a059]" />
          <h3 className="text-sm font-heading font-semibold text-white">Comissões por Mês e Vendedor</h3>
        </div>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger className="bg-[#121418] border-[#2c3035] text-[#d8d4cc] w-48 h-8 text-xs hover:border-[#c5a059]/40 focus:ring-[#c5a059]/30"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-[#1a1d21] border-[#2c3035]">
            <SelectItem value="all" className="text-[#d8d4cc] focus:bg-[#2c3035] focus:text-white">Todos os vendedores</SelectItem>
            {salespeople.map(s => <SelectItem key={s} value={s} className="text-[#d8d4cc] focus:bg-[#2c3035] focus:text-white">{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-[#6e7177] text-center py-12">Nenhuma comissão registrada para este filtro</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#2c3035]">
                <th className="text-left text-[10px] font-medium text-[#6e7177] uppercase tracking-[0.12em] px-2 py-2">Mês de Referência</th>
                <th className="text-right text-[10px] font-medium text-[#6e7177] uppercase tracking-[0.12em] px-2 py-2">Total de Comissão</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.month} className="border-b border-[#2c3035]/60 hover:bg-[#121418]">
                  <td className="px-2 py-2.5 text-sm text-[#d8d4cc]">{r.month}</td>
                  <td className="px-2 py-2.5 text-sm font-semibold text-[#c5a059] text-right">{fmt(r.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="px-2 py-2.5 text-xs font-semibold text-white">Total geral</td>
                <td className="px-2 py-2.5 text-sm font-bold text-white text-right">{fmt(grandTotal)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}