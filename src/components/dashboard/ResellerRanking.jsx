import { Trophy, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const rankings = [
  { name: "Agro Sul Seguros - PR", production: 285000, target: 300000, rank: 1 },
  { name: "Cerrado Prime - GO", production: 248000, target: 250000, rank: 2 },
  { name: "Pampa Seguros - RS", production: 215000, target: 280000, rank: 3 },
  { name: "Mato Verde Corretora - MT", production: 198000, target: 200000, rank: 4 },
  { name: "Triângulo Agro - MG", production: 165000, target: 220000, rank: 5 },
];

export default function ResellerRanking() {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Trophy className="h-4 w-4 text-chart-3" />
        <h3 className="text-sm font-heading font-semibold text-foreground">Ranking de Revendas</h3>
      </div>
      <div className="space-y-3">
        {rankings.map((r) => {
          const pct = Math.round((r.production / r.target) * 100);
          return (
            <div key={r.rank} className="group">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "text-xs font-bold w-5 h-5 rounded flex items-center justify-center",
                    r.rank === 1 ? "bg-chart-3/20 text-chart-3" :
                    r.rank === 2 ? "bg-muted text-muted-foreground" :
                    "bg-muted/50 text-muted-foreground"
                  )}>
                    {r.rank}
                  </span>
                  <span className="text-sm text-foreground font-medium">{r.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">R$ {r.production.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  <span className={cn(
                    "text-[11px] font-medium px-1.5 py-0.5 rounded",
                    pct >= 90 ? "bg-primary/10 text-primary" :
                    pct >= 70 ? "bg-chart-3/10 text-chart-3" :
                    "bg-destructive/10 text-destructive"
                  )}>
                    {pct}%
                  </span>
                </div>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    pct >= 90 ? "bg-primary" :
                    pct >= 70 ? "bg-chart-3" :
                    "bg-destructive"
                  )}
                  style={{ width: `${Math.min(pct, 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}