import { useState } from "react";
import { Hash, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/shared/StatusBadge";
import SortableTh from "@/components/shared/SortableTh";
import { cn } from "@/lib/utils";

const FINALIZADAS_STATUSES = ["apolice_emitida", "negocio_perdido", "cancelada"];
const DUE_SOON_MS = 3 * 24 * 60 * 60 * 1000; // 3 dias

// Data relativa para a coluna "Atualizado" — Hoje / Ontem / N dias atrás,
// caindo para a data absoluta quando fica muito antigo.
function relativeUpdated(d) {
  if (!d) return "-";
  const date = new Date(d);
  const today = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  const sod = (x) => { const c = new Date(x); c.setHours(0, 0, 0, 0); return c; };
  const diff = Math.floor((sod(today) - sod(date)) / dayMs);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Ontem";
  if (diff > 1 && diff < 7) return `${diff} dias atrás`;
  return date.toLocaleDateString("pt-BR");
}

// Tabela de cotações — cabeçalhos clicáveis para ordenar por qualquer coluna
// (processo, cliente, ramo, vendedor, operador, status, prazo, criação,
// atualizado/fechado em). A ordenação é local à tabela; no modo agrupado
// (QuotesGroupedList) cada seção ordena independentemente.
// closingDateMode: exibe "Fechado em" (data do fechamento) em vez de "Atualizado".
const closingDateOf = (q) => q.effectuated_at || q.closing_coverage_start || q.updated_date;
const fmtDate = (d) => (d ? new Date(typeof d === "string" && d.includes("T") ? d : `${d}T00:00:00`).toLocaleDateString("pt-BR") : "-");

const SORT_MAP = {
  "Processo": "process_number",
  "Cliente": "client_name",
  "Ramo": "type",
  "Vendedor": "vendedor",
  "Operador": "operador",
  "Status": "status",
  "Prazo": "sla_deadline",
  "Criação": "created_date",
  "Atualizado": "updated_date",
  "Fechado em": "effectuated_at",
  "Apólice Anterior": "prior_policy_number",
  "Vig. Anterior": "prior_coverage_start",
  "Prêmio Ant.": "prior_premium",
};

export default function QuotesTable({ quotes, userMap, onOpen, onDelete, closingDateMode = false, carteiraMode = false, bare = false }) {
  const [sortKey, setSortKey] = useState(null);
  const [direction, setDirection] = useState("asc");

  const COLS = carteiraMode
    ? ["Processo", "Cliente", "Ramo", "Apólice Anterior", "Vig. Anterior", "Prêmio Ant.", "Vendedor", "Status", "Atualizado", "Ações"]
    : closingDateMode
      ? ["Processo", "Cliente", "Ramo", "Vendedor", "Operador", "Status", "Prazo", "Criação", "Fechado em", "Ações"]
      : ["Processo", "Cliente", "Ramo", "Vendedor", "Operador", "Status", "Prazo", "Criação", "Atualizado", "Ações"];

  const valueFor = (q, key) => {
    switch (key) {
      case "process_number": return q.process_number || "";
      case "client_name": return (q.client_name || "").toLowerCase();
      case "type": return (q.type || "").toLowerCase();
      case "vendedor": return (userMap[q.salesperson_email] || q.salesperson_name || q.salesperson_email || "").toLowerCase();
      case "operador": return (userMap[q.operator_email] || q.operator_name || q.operator_email || "").toLowerCase();
      case "status": return q.status || "";
      case "sla_deadline": return q.sla_deadline || "";
      case "created_date": return q.created_date || "";
      case "updated_date": return q.updated_date || "";
      case "effectuated_at": return closingDateOf(q) || "";
      case "prior_policy_number": return q.prior_policy_number || "";
      case "prior_coverage_start": return q.prior_coverage_start || "";
      case "prior_premium": return Number(q.prior_premium || 0);
      default: return "";
    }
  };

  const handleSort = (key) => {
    if (sortKey === key) {
      setDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setDirection("asc");
    }
  };

  const sorted = sortKey
    ? [...quotes].sort((a, b) => {
        const va = valueFor(a, sortKey);
        const vb = valueFor(b, sortKey);
        const cmp = sortKey === "prior_premium"
          ? (va - vb)
          : String(va).localeCompare(String(vb), "pt-BR");
        return direction === "asc" ? cmp : -cmp;
      })
    : quotes;

  const renderHeader = (label) => {
    const key = SORT_MAP[label];
    if (!key) {
      return <th key={label} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{label}</th>;
    }
    return <SortableTh key={label} label={label} sortKey={key} activeKey={sortKey} direction={direction} onSort={handleSort} />;
  };

  return (
    <div className={bare ? "overflow-hidden" : "bg-white border border-border rounded-xl overflow-hidden shadow-soft"}>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              {COLS.map(renderHeader)}
            </tr>
          </thead>
          <tbody>
            {sorted.map((q) => {
              const isFinalized = FINALIZADAS_STATUSES.includes(q.status);
              const isOverdue = q.sla_deadline && !isFinalized && new Date(q.sla_deadline) < new Date();
              const isDueSoon = q.sla_deadline && !isFinalized && !isOverdue && (new Date(q.sla_deadline) - new Date()) <= DUE_SOON_MS;
              return (
                <tr
                  key={q.id}
                  onClick={() => onOpen(q)}
                  className={cn(
                    "border-b border-border/50 transition-colors cursor-pointer",
                    isOverdue ? "bg-destructive/5 hover:bg-destructive/10" : isDueSoon ? "bg-chart-3/5 hover:bg-chart-3/10" : "hover:bg-muted/30"
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Hash className="h-3.5 w-3.5 text-primary/60" />
                      {q.process_number || "-"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 text-sm text-foreground">
                      {(isOverdue || isDueSoon) && (
                        <span className={cn("h-2 w-2 rounded-full shrink-0", isOverdue ? "bg-destructive" : "bg-chart-3")} />
                      )}
                      {q.client_name || "-"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{q.type || "-"}</td>
                  {carteiraMode ? (
                    <>
                      <td className="px-4 py-3 text-xs">
                        {q.prior_policy_number ? (
                          <div className="space-y-0.5">
                            <div className="font-medium text-foreground">{q.prior_policy_number}</div>
                            {q.prior_insurer && <div className="text-muted-foreground">{q.prior_insurer}</div>}
                          </div>
                        ) : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {q.prior_coverage_start ? `${fmtDate(q.prior_coverage_start)} → ${fmtDate(q.prior_coverage_end)}` : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {q.prior_premium ? `R$ ${Number(q.prior_premium).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{userMap[q.salesperson_email] || q.salesperson_name || q.salesperson_email || "-"}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{userMap[q.salesperson_email] || q.salesperson_name || q.salesperson_email || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{userMap[q.operator_email] || q.operator_name || q.operator_email || "-"}</td>
                    </>
                  )}
                  <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                  {!carteiraMode && (
                    <td className="px-4 py-3">
                      <div className={cn("flex items-center gap-1.5 text-xs whitespace-nowrap", isOverdue ? "text-destructive font-semibold" : isDueSoon ? "text-chart-3 font-semibold" : "text-muted-foreground")}>
                        {q.sla_deadline ? (
                          <>
                            {(isOverdue || isDueSoon) && <span className={cn("h-1.5 w-1.5 rounded-full", isOverdue ? "bg-destructive" : "bg-chart-3")} />}
                            {new Date(q.sla_deadline).toLocaleDateString("pt-BR")}
                            {isOverdue && " · Vencido"}
                            {isDueSoon && " · Vence em breve"}
                          </>
                        ) : "-"}
                      </div>
                    </td>
                  )}
                  {!carteiraMode && (
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {fmtDate(q.created_date)}
                    </td>
                  )}
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                    {closingDateMode ? fmtDate(closingDateOf(q)) : (q.updated_date ? new Date(q.updated_date).toLocaleDateString("pt-BR") : "-")}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-foreground hover:text-primary" onClick={() => onOpen(q)} title="Abrir processo">
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); onDelete(q); }} title="Excluir">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sorted.length === 0 && (
        <div className="py-12 text-center text-sm text-muted-foreground">Nenhum processo encontrado</div>
      )}
    </div>
  );
}