import { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { exportToCsv } from "@/lib/exportCsv";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const MONTH_NAMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export default function MonthlyResellerSummaryTab({ policies, commissions, resellers }) {
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [monthNum, setMonthNum] = useState(String(now.getMonth() + 1).padStart(2, "0"));
  const month = `${year}-${monthNum}`;
  const yearOptions = Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - 3 + i));

  const resellerName = (id) => resellers.find((r) => r.id === id)?.name || "Sem revenda";

  const rows = useMemo(() => {
    const totals = {};
    policies.forEach((p) => {
      if (!p.start_date || p.start_date.slice(0, 7) !== month) return;
      const key = p.reseller_id || "sem_revenda";
      if (!totals[key]) totals[key] = { policiesCount: 0, premium: 0, commission: 0 };
      totals[key].policiesCount += 1;
      totals[key].premium += p.premium || 0;
    });
    commissions.forEach((c) => {
      if (c.month_reference !== month) return;
      const key = c.reseller_id || "sem_revenda";
      if (!totals[key]) totals[key] = { policiesCount: 0, premium: 0, commission: 0 };
      totals[key].commission += c.commission_value || 0;
    });
    return Object.entries(totals)
      .map(([id, t]) => ({ id, name: id === "sem_revenda" ? "Sem revenda" : resellerName(id), ...t }))
      .sort((a, b) => b.premium - a.premium);
  }, [policies, commissions, resellers, month]);

  const totalPolicies = rows.reduce((s, r) => s + r.policiesCount, 0);
  const totalPremium = rows.reduce((s, r) => s + r.premium, 0);
  const totalCommission = rows.reduce((s, r) => s + r.commission, 0);

  const handleExportExcel = () => {
    const data = rows.map((r) => ({
      "Revenda": r.name,
      "Apólices": r.policiesCount,
      "Prêmio Total": r.premium,
      "Comissão Total": r.commission,
    }));
    exportToCsv(`resumo_mensal_revendas_${month}.csv`, data);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`Resumo Mensal por Revenda - ${month}`, 14, 16);
    doc.setFontSize(10);
    let y = 28;
    doc.text("Revenda", 14, y);
    doc.text("Apólices", 110, y);
    doc.text("Prêmio", 140, y);
    doc.text("Comissão", 175, y);
    y += 6;
    rows.forEach((r) => {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(String(r.name).slice(0, 40), 14, y);
      doc.text(String(r.policiesCount), 110, y);
      doc.text(fmt(r.premium), 140, y);
      doc.text(fmt(r.commission), 175, y);
      y += 6;
    });
    y += 4;
    doc.setFontSize(10);
    doc.text(`Total: ${totalPolicies} apólices | ${fmt(totalPremium)} | ${fmt(totalCommission)}`, 14, y);
    doc.save(`resumo_mensal_revendas_${month}.pdf`);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Select value={monthNum} onValueChange={setMonthNum}>
          <SelectTrigger className="w-36 bg-muted/50 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            {MONTH_NAMES.map((name, i) => (
              <SelectItem key={name} value={String(i + 1).padStart(2, "0")}>{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={year} onValueChange={setYear}>
          <SelectTrigger className="w-24 bg-muted/50 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            {yearOptions.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={handleExportExcel} disabled={rows.length === 0}>
          <Download className="h-4 w-4 mr-2" />Excel
        </Button>
        <Button variant="outline" size="sm" onClick={handleExportPdf} disabled={rows.length === 0}>
          <FileText className="h-4 w-4 mr-2" />PDF
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhuma produção registrada neste mês</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                <th className="text-left py-2 px-3">Revenda</th>
                <th className="text-right py-2 px-3">Apólices</th>
                <th className="text-right py-2 px-3">Prêmio Total</th>
                <th className="text-right py-2 px-3">Comissão Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border/50">
                  <td className="py-2.5 px-3">{r.name}</td>
                  <td className="py-2.5 px-3 text-right">{r.policiesCount}</td>
                  <td className="py-2.5 px-3 text-right">{fmt(r.premium)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-foreground">{fmt(r.commission)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border font-semibold text-foreground">
                <td className="py-2.5 px-3">Total</td>
                <td className="py-2.5 px-3 text-right">{totalPolicies}</td>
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