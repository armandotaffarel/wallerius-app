import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { FileText } from "lucide-react";
import { fmtBRL } from "@/lib/salesCentralData";

const fmtDate = (d) =>
  d ? new Date(String(d).slice(0, 10) + "T00:00:00").toLocaleDateString("pt-BR") : "—";

const baseDateOf = (p) =>
  p.start_date || p.closing_coverage_start || p.effectuated_at || p.created_date;

// Lista dos negócios efetivamente fechados (apólices emitidas + cotações efetivadas)
// dentro de um período. Mostra o cliente de cada negócio e abre o processo.
export default function FechamentosLista({
  policies,
  vendedores,
  title = "Fechamentos do período",
  emptyText = "Nenhum negócio fechado no período.",
  dateKey,
}) {
  const navigate = useNavigate();
  const dateOf = (p) => (dateKey ? p[dateKey] : baseDateOf(p));

  const nameByEmail = useMemo(() => {
    const map = new Map();
    (vendedores || []).forEach((v) =>
      map.set(v.email, v.nickname || v.display_name || v.full_name || v.email)
    );
    return map;
  }, [vendedores]);

  const rows = useMemo(
    () => [...(policies || [])].sort((a, b) => String(dateOf(b)).localeCompare(String(dateOf(a)))),
    [policies]
  );

  const total = rows.reduce((s, p) => s + Number(p.premium || 0), 0);

  const open = (p) => {
    if (p.quote_id) navigate(`/processo-cotacao?id=${p.quote_id}`);
    else if (p.id) navigate(`/gestao-apolices/${p.id}`);
  };

  return (
    <div className="bg-card border border-border rounded-xl shadow-soft overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border">
        <h3 className="text-sm font-heading font-semibold flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" /> {title}
        </h3>
        <span className="text-xs text-muted-foreground shrink-0">
          {rows.length} negócios · {fmtBRL(total)}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <th className="text-left font-medium px-4 py-2">Data</th>
              <th className="text-left font-medium px-3 py-2">Cliente</th>
              <th className="text-left font-medium px-3 py-2 hidden md:table-cell">Vendedor</th>
              <th className="text-left font-medium px-3 py-2 hidden lg:table-cell">Ramo</th>
              <th className="text-left font-medium px-3 py-2 hidden lg:table-cell">Seguradora</th>
              <th className="text-right font-medium px-4 py-2">Prêmio</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => (
              <tr
                key={p.id || p.process_number || i}
                onClick={() => open(p)}
                className="border-t border-border/60 hover:bg-muted/30 cursor-pointer"
                title="Abrir o processo deste negócio"
              >
                <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{fmtDate(dateOf(p))}</td>
                <td className="px-3 py-2.5 font-medium truncate max-w-[240px]">{p.client_name || "—"}</td>
                <td className="px-3 py-2.5 hidden md:table-cell text-muted-foreground truncate">
                  {p.salesperson_name || nameByEmail.get(p.salesperson_email) || p.salesperson_email || "—"}
                </td>
                <td className="px-3 py-2.5 hidden lg:table-cell text-muted-foreground">{p.insurance_line || "—"}</td>
                <td className="px-3 py-2.5 hidden lg:table-cell text-muted-foreground">{p.insurer || "—"}</td>
                <td className="px-4 py-2.5 text-right font-medium">{fmtBRL(p.premium)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-muted-foreground py-8 text-sm">{emptyText}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}