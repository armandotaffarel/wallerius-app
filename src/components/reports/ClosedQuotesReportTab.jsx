import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { exportToCsv } from "@/lib/exportCsv";

const monthLabel = (key) => {
  const [y, m] = key.split("-");
  return `${["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"][parseInt(m) - 1]}/${y.slice(2)}`;
};

export default function ClosedQuotesReportTab({ quotes, salesperson, onSalespersonChange, period, onPeriodChange }) {
  const salespeople = useMemo(() => {
    const names = new Set(quotes.map((q) => q.salesperson_name).filter(Boolean));
    return Array.from(names).sort();
  }, [quotes]);

  // Data de referência do fechamento: prioriza `effectuated_at` (marcada no schema como
  // "usada para relatórios e filtros de período"), com fallback para `closing_coverage_start`
  // (início de vigência), `negotiation_closed_at` e `updated_date`. Antes usávamos apenas
  // `negotiation_closed_at`, que quase nunca é preenchido — o relatório exibia zero registros.
  const closeDate = (q) => q.effectuated_at || q.closing_coverage_start || q.negotiation_closed_at || q.updated_date;

  const closedQuotes = useMemo(() => {
    const monthsLimit = parseInt(period);
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - monthsLimit);
    return quotes.filter((q) => {
      if (q.status !== "negocio_efetivado") return false;
      const ref = closeDate(q);
      if (!ref) return false;
      if (salesperson !== "todos" && q.salesperson_name !== salesperson) return false;
      return new Date(ref) >= cutoff;
    });
  }, [quotes, salesperson, period]);

  const bySalesperson = useMemo(() => {
    const map = {};
    closedQuotes.forEach((q) => {
      const key = q.salesperson_name || "Não atribuído";
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
  }, [closedQuotes]);

  const byMonth = useMemo(() => {
    const map = {};
    closedQuotes.forEach((q) => {
      const ref = closeDate(q);
      if (!ref) return;
      const key = ref.slice(0, 7);
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0])).map(([key, count]) => ({ key, month: monthLabel(key), count }));
  }, [closedQuotes]);

  const handleExport = () => {
    const rows = closedQuotes.map((q) => ({
      "Processo": q.process_number || "",
      "Cliente": q.client_name || "",
      "Ramo": q.type || "",
      "Seguradora": q.closed_insurer || q.insurer || "",
      "Prêmio Líquido": q.net_premium || 0,
      "Prêmio Total": q.total_premium || 0,
      "Comissão Trabalhada": q.worked_commission || 0,
      "Vendedor": q.salesperson_name || q.salesperson_email || "",
      "Fechada em": closeDate(q) ? new Date(closeDate(q)).toLocaleDateString("pt-BR") : "",
    }));
    exportToCsv(`cotacoes_fechadas_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={salesperson} onValueChange={onSalespersonChange}>
          <SelectTrigger className="w-48 bg-muted/50 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os vendedores</SelectItem>
            {salespeople.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={period} onValueChange={onPeriodChange}>
          <SelectTrigger className="w-40 bg-muted/50 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="3">Últimos 3 meses</SelectItem>
            <SelectItem value="6">Últimos 6 meses</SelectItem>
            <SelectItem value="12">Últimos 12 meses</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={closedQuotes.length === 0}>
          <Download className="h-4 w-4 mr-2" /> Exportar
        </Button>
        <span className="text-xs text-muted-foreground ml-auto">Total de cotações fechadas: {closedQuotes.length}</span>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-4">Cotações Fechadas por Mês</h3>
        {byMonth.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhuma cotação fechada no período</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byMonth}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 35% 18%)" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => [v, "Fechadas"]} contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="count" name="Fechadas" fill="hsl(225 72% 37%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-4">Cotações Fechadas por Vendedor</h3>
        {bySalesperson.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhuma cotação fechada no período</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="text-left py-2 px-3">Vendedor</th>
                  <th className="text-right py-2 px-3">Cotações Fechadas</th>
                </tr>
              </thead>
              <tbody>
                {bySalesperson.map((s) => (
                  <tr key={s.name} className="border-b border-border/50">
                    <td className="py-2.5 px-3">{s.name}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-foreground">{s.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}