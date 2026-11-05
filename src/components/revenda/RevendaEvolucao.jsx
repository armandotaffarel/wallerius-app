import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { TrendingUp, TrendingDown } from "lucide-react";
import { formatBRL } from "@/lib/revendaHomeMetrics";

const BLUE = "#2563eb";
const CARD = "#ffffff";
const BORDER = "#e2e8f0";
const MUTED = "#64748b";

// Evolução do prêmio realizado por mês, com a leitura de crescimento ou defasagem
// do mês atual contra o mês anterior.
export default function RevendaEvolucao({ series = [] }) {
  const current = series[series.length - 1];
  const previous = series[series.length - 2];
  const diff = (current?.premium || 0) - (previous?.premium || 0);
  const pct = previous?.premium > 0 ? Math.round((diff / previous.premium) * 100) : null;
  const growing = diff >= 0;
  const Icon = growing ? TrendingUp : TrendingDown;

  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-5">
        <div>
          <h3 className="text-sm font-heading font-semibold text-foreground tracking-tight">Evolução da produção</h3>
          <p className="text-[11px] text-muted-foreground mt-1">Prêmio realizado por mês de vigência</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${
            growing
              ? "text-secondary border-secondary/30 bg-secondary/10"
              : "text-destructive border-destructive/30 bg-destructive/10"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
          {growing ? "Crescimento" : "Defasagem"} de {formatBRL(Math.abs(diff))}
          {pct !== null && ` · ${Math.abs(pct)}%`}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="rounded-lg bg-muted/40 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Mês atual</p>
          <p className="text-sm font-semibold text-foreground">{formatBRL(current?.premium)}</p>
          <p className="text-[11px] text-muted-foreground">{current?.count || 0} apólices</p>
        </div>
        <div className="rounded-lg bg-muted/40 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Mês anterior</p>
          <p className="text-sm font-semibold text-foreground">{formatBRL(previous?.premium)}</p>
          <p className="text-[11px] text-muted-foreground">{previous?.count || 0} apólices</p>
        </div>
        <div className="rounded-lg bg-muted/40 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Variação</p>
          <p className={`text-sm font-semibold ${growing ? "text-secondary" : "text-destructive"}`}>
            {growing ? "+" : "-"}
            {formatBRL(Math.abs(diff))}
          </p>
          <p className="text-[11px] text-muted-foreground">último mês</p>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={series} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="revendaPremioGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BLUE} stopOpacity={0.25} />
              <stop offset="100%" stopColor={BLUE} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={BORDER} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: MUTED }} axisLine={{ stroke: BORDER }} tickLine={false} dy={6} />
          <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
          <Tooltip
            formatter={(v) => [formatBRL(Number(v)), "Prêmio"]}
            cursor={{ stroke: BLUE, strokeOpacity: 0.3, strokeWidth: 1 }}
            contentStyle={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 12 }}
            labelStyle={{ color: MUTED, fontWeight: 600 }}
          />
          <Area
            type="monotone"
            dataKey="premium"
            stroke={BLUE}
            strokeWidth={2.5}
            fill="url(#revendaPremioGrad)"
            dot={{ r: 2, fill: BLUE, strokeWidth: 0 }}
            activeDot={{ r: 4, fill: BLUE, stroke: CARD, strokeWidth: 1 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}