import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import HomeSectionCard from "./HomeSectionCard";
import { cn } from "@/lib/utils";
import { formatBRL, formatCompactBRL, monthShort } from "@/lib/homeOverview";

const trendTag = (v) => {
  if (!v.hasBase) return { text: "Sem base de comparação", direction: "flat" };
  const sign = v.diff > 0 ? "+" : v.diff < 0 ? "−" : "";
  return { text: `${sign}${Math.abs(v.pct).toLocaleString("pt-BR")}%`, direction: v.direction };
};

const TAG_STYLE = {
  up: "text-secondary bg-secondary/10 border-secondary/20",
  down: "text-destructive bg-destructive/10 border-destructive/20",
  flat: "text-muted-foreground bg-muted border-border",
};

// Comparação do prêmio acumulado do período com o mesmo intervalo do mês anterior,
// com a diferença absoluta e percentual de prêmio e de apólices.
export default function HomeEvolutionChart({ comparison, period, className }) {
  const { series = [], premium, count } = comparison || {};
  const empty = !premium?.current && !premium?.previous;
  const premiumTag = trendTag(premium || { hasBase: false });
  const countTag = trendTag(count || { hasBase: false });
  const Icon = premiumTag.direction === "up" ? TrendingUp : premiumTag.direction === "down" ? TrendingDown : Minus;

  return (
    <HomeSectionCard
      title="Evolução da produção"
      subtitle={`Prêmio acumulado · ${monthShort(period.monthKey)} vs ${monthShort(period.previousMonthKey)}`}
      className={cn("xl:col-span-2", className)}
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4">
        <div className="rounded-lg bg-muted/40 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Período atual</p>
          <p className="text-sm font-semibold text-foreground">{formatBRL(premium?.current)}</p>
          <p className="text-[11px] text-muted-foreground">{count?.current || 0} apólices</p>
        </div>
        <div className="rounded-lg bg-muted/40 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Período anterior</p>
          <p className="text-sm font-semibold text-foreground">{formatBRL(premium?.previous)}</p>
          <p className="text-[11px] text-muted-foreground">{count?.previous || 0} apólices</p>
        </div>
        <div className="rounded-lg bg-muted/40 px-3 py-2 col-span-2 sm:col-span-1">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Variação</p>
          <div className="flex items-center gap-1.5 flex-wrap">
            {premium?.hasBase ? (
              <>
                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded border ${TAG_STYLE[premiumTag.direction]}`}>
                  <Icon className="h-3 w-3" />
                  {premiumTag.text}
                </span>
                <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded border ${TAG_STYLE[countTag.direction]}`}>
                  {countTag.text}
                </span>
              </>
            ) : (
              <span className="text-[11px] font-medium text-muted-foreground">Sem base de comparação</span>
            )}
          </div>
          {premium?.hasBase && (
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {`${premium.diff >= 0 ? "+" : "−"}${formatBRL(Math.abs(premium.diff))} de prêmio · ${count?.diff >= 0 ? "+" : "−"}${Math.abs(count?.diff || 0)} apólices`}
            </p>
          )}
        </div>
      </div>

      {empty ? (
        <div className="flex-1 min-h-[200px] flex items-center justify-center rounded-lg border border-dashed border-border">
          <p className="text-xs text-muted-foreground">Sem produção registrada neste período e no anterior.</p>
        </div>
      ) : (
        <div className="flex-1 min-h-[200px]">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={series} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                tickLine={false}
                interval="preserveStartEnd"
                dy={6}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
              />
              <Tooltip
                formatter={(value, name) => [formatCompactBRL(value), name === "atual" ? "Período atual" : "Período anterior"]}
                labelFormatter={(label) => `Dia ${label}`}
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: "hsl(var(--muted-foreground))", fontWeight: 600 }}
              />
              <Line type="monotone" dataKey="atual" stroke="hsl(var(--secondary))" strokeWidth={2.5} dot={false} />
              <Line
                type="monotone"
                dataKey="anterior"
                stroke="hsl(var(--muted-foreground))"
                strokeDasharray="4 4"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-4 mt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="h-1.5 w-4 rounded-full bg-secondary" /> {monthShort(period.monthKey)}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="h-1.5 w-4 rounded-full bg-muted-foreground/60" /> {monthShort(period.previousMonthKey)}
            </span>
          </div>
        </div>
      )}
    </HomeSectionCard>
  );
}