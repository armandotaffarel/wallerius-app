import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";

// Cabeçalho de tabela clicável para ordenar por um campo numérico (ex: prêmio, comissão)
export default function SortableTh({ label, sortKey, activeKey, direction, onSort, align = "left" }) {
  const isActive = activeKey === sortKey;
  const alignClass = align === "right" ? "text-right justify-end" : align === "center" ? "text-center justify-center" : "text-left justify-start";
  return (
    <th className={`${alignClass === "text-right" ? "text-right" : alignClass === "text-center" ? "text-center" : "text-left"} text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap`}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 ${alignClass} hover:text-foreground transition-colors ${isActive ? "text-primary" : ""}`}
      >
        {label}
        {isActive ? (
          direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" />
        )}
      </button>
    </th>
  );
}