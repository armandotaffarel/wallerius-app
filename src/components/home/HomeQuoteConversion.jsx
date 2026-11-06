import { useMemo } from "react";
import HomeSectionCard from "@/components/home/HomeSectionCard";
import { buildQuoteConversion } from "@/lib/quoteConversion";

const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Cotações solicitadas no mês, conversão em negócios efetivados e quanto ficou por efetivar.
export default function HomeQuoteConversion({ quotes = [], monthKey, monthName }) {
  const conv = useMemo(() => buildQuoteConversion(quotes, monthKey), [quotes, monthKey]);

  return (
    <HomeSectionCard
      title="Cotações solicitadas e conversão"
      subtitle={`${monthName} · ${conv.total} solicitada(s) · ${conv.wonCount} efetivada(s)`}
      action={
        <span className="text-[11px] font-semibold text-secondary bg-secondary/10 rounded-full px-2 py-0.5 shrink-0">
          {conv.pct.toLocaleString("pt-BR")}% de conversão
        </span>
      }
    >
      {conv.rows.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhuma cotação solicitada no mês</p>
      ) : (
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="text-muted-foreground text-left sticky top-0 bg-card">
              <tr>
                <th className="py-2 font-medium">Segurado</th>
                <th className="py-2 font-medium">Estágio</th>
                <th className="py-2 font-medium text-right">Realizado</th>
                <th className="py-2 font-medium text-right">Não efetivado</th>
              </tr>
            </thead>
            <tbody>
              {conv.rows.map((r) => (
                <tr key={r.id} className="border-t border-border/60">
                  <td className="py-2 pr-2 font-medium text-foreground">{r.name}</td>
                  <td className="py-2 pr-2">
                    <span className={r.won ? "text-secondary font-medium" : r.lost ? "text-destructive" : "text-muted-foreground"}>
                      {r.stage}
                    </span>
                  </td>
                  <td className="py-2 text-right text-secondary">{r.realized ? brl(r.realized) : "—"}</td>
                  <td className="py-2 text-right text-muted-foreground">{r.pending ? brl(r.pending) : "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border font-semibold text-foreground">
                <td className="py-2" colSpan={2}>Total</td>
                <td className="py-2 text-right text-secondary">{brl(conv.realized)}</td>
                <td className="py-2 text-right">{brl(conv.pending)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </HomeSectionCard>
  );
}