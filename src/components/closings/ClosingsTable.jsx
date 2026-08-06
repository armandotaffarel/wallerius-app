import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import SortableTh from "@/components/shared/SortableTh";

const fmtCurrency = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Aceita tanto datas simples ("YYYY-MM-DD") quanto datas/horas completas em ISO (com "T"),
// evitando quebrar ao formatar o novo campo effectuated_at (que já inclui hora).
const fmtDate = (d) => {
  if (!d) return "-";
  const iso = typeof d === "string" && d.includes("T") ? d : `${d}T00:00:00`;
  return new Date(iso).toLocaleDateString("pt-BR");
};

export default function ClosingsTable({ quotes, onEdit, userRole, sortKey, sortDir, onSort }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-x-auto">
      <table className="w-full text-sm whitespace-nowrap">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="text-left px-4 py-3 font-medium">Processo</th>
            <th className="text-left px-4 py-3 font-medium">Cliente</th>
            <th className="text-left px-4 py-3 font-medium">Seguradora</th>
            <th className="text-left px-4 py-3 font-medium">Ramo</th>
            <th className="text-left px-4 py-3 font-medium">Vendedor</th>
            <th className="text-left px-4 py-3 font-medium">Preposto</th>
            <SortableTh label="Prêmio Líquido" sortKey="net_premium" activeKey={sortKey} direction={sortDir} onSort={onSort} align="right" />
            <SortableTh label="Prêmio Total" sortKey="total_premium" activeKey={sortKey} direction={sortDir} onSort={onSort} align="right" />
            <th className="text-center px-4 py-3 font-medium">Parcelas</th>
            <th className="text-left px-4 py-3 font-medium">Data Fechamento</th>
            <th className="text-left px-4 py-3 font-medium">Vigência Início</th>
            <th className="text-right px-4 py-3 font-medium">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/50">
          {quotes.map((q) => (
            <tr key={q.id} className="hover:bg-muted/20">
              <td className="px-4 py-3 font-medium text-foreground">{q.process_number}</td>
              <td className="px-4 py-3">{q.client_name}</td>
              <td className="px-4 py-3">{q.closed_insurer || "-"}</td>
              <td className="px-4 py-3">{q.type}</td>
              <td className="px-4 py-3">{q.salesperson_name}</td>
              <td className="px-4 py-3">
                {q.preposto1_vendedor_name || "-"}
                {q.preposto2_vendedor_name ? ` / ${q.preposto2_vendedor_name}` : ""}
              </td>
              <td className="px-4 py-3 text-right">{fmtCurrency(q.net_premium)}</td>
              <td className="px-4 py-3 text-right">{fmtCurrency(q.total_premium || q.net_premium)}</td>
              <td className="px-4 py-3 text-center">{q.installments_count ? `${q.installments_count}x` : "-"}</td>
              <td className="px-4 py-3">{fmtDate(q.base_closing_date || q.effectuated_at)}</td>
              <td className="px-4 py-3">{fmtDate(q.closing_coverage_start)}</td>
              <td className="px-4 py-3 text-right">
                {q._isPolicy ? (
                  <span className="text-xs text-muted-foreground">Importado</span>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => onEdit(q)}>
                    <Pencil className="h-3.5 w-3.5 mr-1.5" /> Editar
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}