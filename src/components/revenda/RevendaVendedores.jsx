import { Users } from "lucide-react";
import { formatBRL } from "@/lib/revendaHomeMetrics";

// Apólices emitidas e prêmio por vendedor da revenda — o apelido cadastrado é o nome.
export default function RevendaVendedores({ rows = [], monthName }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
      <div className="flex items-center gap-2 mb-4">
        <Users className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-heading font-semibold text-foreground">Apólices emitidas por vendedor</h3>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhum vendedor vinculado a esta revenda</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                {["Vendedor", `Apólices (${monthName})`, "Prêmio no mês", "Carteira"].map((h) => (
                  <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-3 py-2 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email} className="border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors">
                  <td className="px-3 py-2.5 text-sm font-medium text-foreground">{r.name}</td>
                  <td className="px-3 py-2.5 text-sm text-foreground">{r.monthCount}</td>
                  <td className="px-3 py-2.5 text-sm font-semibold text-foreground whitespace-nowrap">{formatBRL(r.monthPremium)}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                    {r.totalCount} apólices · {formatBRL(r.totalPremium)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}