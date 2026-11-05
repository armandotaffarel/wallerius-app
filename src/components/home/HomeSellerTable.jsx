import HomeSectionCard from "./HomeSectionCard";
import { formatBRL } from "@/lib/homeOverview";

// Produção por vendedor no período, usando o apelido cadastrado como nome.
// Clicar em um vendedor aplica o mesmo filtro no restante da tela.
export default function HomeSellerTable({ rows = [], totalPremium = 0, onSelectSeller, activeSeller }) {
  return (
    <HomeSectionCard title="Produção por vendedor" subtitle="Apólices emitidas e prêmio no período">
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma apólice emitida no período selecionado.</p>
      ) : (
        <div className="flex flex-col h-full">
          <div className="grid grid-cols-[1fr_54px_92px] gap-2 text-[10px] uppercase tracking-wider text-muted-foreground pb-2 border-b border-border">
            <span>Vendedor</span>
            <span className="text-right">Apól.</span>
            <span className="text-right">Prêmio</span>
          </div>
          <ul className="divide-y divide-border/60">
            {rows.map((r) => {
              const share = totalPremium > 0 ? Math.round((r.premium / totalPremium) * 100) : 0;
              const active = activeSeller === r.email;
              return (
                <li key={r.email}>
                  <button
                    type="button"
                    onClick={() => onSelectSeller?.(active ? "todos" : r.email)}
                    className={`w-full grid grid-cols-[1fr_54px_92px] gap-2 py-2 items-center text-left rounded-md px-1 transition-colors ${
                      active ? "bg-primary/5" : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{r.name}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <div className="h-1 w-full max-w-[90px] rounded-full bg-muted overflow-hidden">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(share, 100)}%` }} />
                        </div>
                        <span className="text-[10px] text-muted-foreground">{share}%</span>
                      </div>
                    </div>
                    <span className="text-xs text-foreground text-right tabular-nums">{r.count}</span>
                    <span className="text-xs text-foreground text-right tabular-nums">{formatBRL(r.premium)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="grid grid-cols-[1fr_54px_92px] gap-2 pt-2 mt-auto border-t border-border text-xs font-semibold text-foreground">
            <span>Total</span>
            <span className="text-right tabular-nums">{rows.reduce((s, r) => s + r.count, 0)}</span>
            <span className="text-right tabular-nums">{formatBRL(rows.reduce((s, r) => s + r.premium, 0))}</span>
          </div>
        </div>
      )}
    </HomeSectionCard>
  );
}