import { Button } from "@/components/ui/button";
import { Pencil, ArrowUpDown, ArrowUp, ArrowDown, Filter } from "lucide-react";
import SortableTh from "@/components/shared/SortableTh";
import InsurerBadge from "@/components/shared/InsurerBadge";

const fmtCurrency = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Aceita tanto datas simples ("YYYY-MM-DD") quanto datas/horas completas em ISO (com "T"),
// evitando quebrar ao formatar o novo campo effectuated_at (que já inclui hora).
const fmtDate = (d) => {
  if (!d) return "-";
  const iso = typeof d === "string" && d.includes("T") ? d : `${d}T00:00:00`;
  return new Date(iso).toLocaleDateString("pt-BR");
};

// Cabeçalho clicável que filtra a coluna "clicando" (cicla: todos → v1 → v2 → ... → todos).
function CycleTh({ label, active, current, onClick, align = "left" }) {
  const alignClass = align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
  return (
    <th
      onClick={onClick}
      className={`${alignClass} px-4 py-3 font-medium cursor-pointer select-none hover:text-primary transition-colors whitespace-nowrap`}
      title={`Clique para filtrar por ${label}: ${active ? current : "todos"} → próximo`}
    >
      <span className={`inline-flex items-center gap-1.5 ${align === "right" ? "flex-row-reverse" : ""}`}>
        {label}
        {active ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-primary font-semibold max-w-[160px] truncate">
            <Filter className="h-3 w-3 shrink-0" />
            <span className="truncate">{current}</span>
          </span>
        ) : (
          <Filter className="h-3 w-3 opacity-40" />
        )}
      </span>
    </th>
  );
}

export default function ClosingsTable({
  quotes,
  onEdit,
  userRole,
  sortKey,
  sortDir,
  onSort,
  onSortClient,
  onCycleVendedor,
  onCycleSeguradora,
  onCycleRevenda,
  salespersonFilter,
  insurerFilter,
  resellerFilter,
  readOnly = false,
}) {
  const totalNet = quotes.reduce((s, q) => s + (Number(q.net_premium) || 0), 0);
  const totalFull = quotes.reduce((s, q) => s + (Number(q.total_premium || q.net_premium) || 0), 0);

  const clientSorted = sortKey === "client_name";
  const clientArrow = clientSorted
    ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)
    : <ArrowUpDown className="h-3 w-3 opacity-40" />;

  return (
    <div className="bg-card border border-border rounded-xl overflow-x-auto">
      <table className="w-full text-sm whitespace-nowrap">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="text-left px-4 py-3 font-medium">Processo</th>
            <th
              onClick={onSortClient}
              className="text-left px-4 py-3 font-medium cursor-pointer select-none hover:text-primary transition-colors"
              title="Clique para ordenar alfabeticamente"
            >
              <span className="inline-flex items-center gap-1.5">
                Cliente {clientArrow}
              </span>
            </th>
            <CycleTh label="Seguradora" active={insurerFilter !== "all"} current={insurerFilter} onClick={onCycleSeguradora} />
            <th className="text-left px-4 py-3 font-medium">Ramo</th>
            <CycleTh label="Vendedor" active={salespersonFilter !== "all"} current={salespersonFilter} onClick={onCycleVendedor} />
            <th className="text-left px-4 py-3 font-medium">Preposto</th>
            <CycleTh label="Revenda" active={resellerFilter !== "all"} current={resellerFilter} onClick={onCycleRevenda} />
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
              <td className="px-4 py-3">{q.closed_insurer ? <InsurerBadge name={q.closed_insurer} /> : "-"}</td>
              <td className="px-4 py-3">{q.type}</td>
              <td className="px-4 py-3">{q.salesperson_name}</td>
              <td className="px-4 py-3">
                {q.preposto1_vendedor_name || "-"}
                {q.preposto2_vendedor_name ? ` / ${q.preposto2_vendedor_name}` : ""}
              </td>
              <td className="px-4 py-3">{q.reseller_name || "-"}</td>
              <td className="px-4 py-3 text-right">{fmtCurrency(q.net_premium)}</td>
              <td className="px-4 py-3 text-right">{fmtCurrency(q.total_premium || q.net_premium)}</td>
              <td className="px-4 py-3 text-center">{q.installments_count ? `${q.installments_count}x` : "-"}</td>
              <td className="px-4 py-3">{fmtDate(q.display_closing_date || q.effectuated_at)}</td>
              <td className="px-4 py-3">{fmtDate(q.closing_coverage_start)}</td>
              <td className="px-4 py-3 text-right">
                {q._isPolicy ? (
                  <span className="text-xs text-muted-foreground">Importado</span>
                ) : readOnly ? (
                  <span className="text-xs text-muted-foreground">—</span>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => onEdit(q)}>
                    <Pencil className="h-3.5 w-3.5 mr-1.5" /> Editar
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-border bg-muted/30 font-semibold text-foreground">
            <td colSpan={7} className="px-4 py-3 text-right">
              Total ({quotes.length} registro{quotes.length === 1 ? "" : "s"})
            </td>
            <td className="px-4 py-3 text-right tabular-nums">{fmtCurrency(totalNet)}</td>
            <td className="px-4 py-3 text-right tabular-nums">{fmtCurrency(totalFull)}</td>
            <td colSpan={4} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}