import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { cn } from "@/lib/utils";

const tick = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };
const tooltip = {
  background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12,
  fontSize: 13, boxShadow: "0 8px 24px hsl(var(--foreground) / 0.08)",
};

export default function MasterTimeSeries({ data, xKey, series, label, formatValue, formatAxis, stacked = false, activeIndex = -1, className }) {
  const topSeries = stacked ? data.map((row) => series.reduce((top, { key }) => row[key] > 0 ? key : top, null)) : [];
  return (
    <div className="max-w-full overflow-x-auto">
      <div className={cn("h-60 md:h-[18.5rem]", className)}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={50}>
          <BarChart data={data} accessibilityLayer aria-label={label} barCategoryGap={stacked ? "40%" : "53%"} margin={{ top: 8, right: 12, bottom: 1, left: 0 }}>
            <CartesianGrid stroke="hsl(var(--border) / 0.9)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey={xKey} tick={tick} tickLine={false} axisLine={false} tickMargin={9} minTickGap={12} interval="preserveStartEnd" />
            <YAxis width={82} tick={tick} tickLine={false} axisLine={false} tickMargin={8} tickCount={5} tickFormatter={formatAxis} />
            <Tooltip
              formatter={(v) => formatValue(Number(v))}
              cursor={{ fill: "hsl(var(--muted) / 0.65)" }}
              contentStyle={tooltip}
              itemStyle={{ color: "hsl(var(--foreground))" }}
              labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600, marginBottom: 4 }}
            />
            {series.map(({ key, name, color }) => (
              <Bar key={key} dataKey={key} name={name} fill={color} stackId={stacked ? "premio" : undefined}
                maxBarSize={stacked ? 52 : 64} radius={stacked ? 0 : [5, 5, 0, 0]}
                stroke={stacked ? "hsl(var(--card))" : undefined} strokeWidth={stacked ? 1.5 : 0} isAnimationActive={false}>
                {(stacked || activeIndex >= 0) && data.map((row, index) => (
                  <Cell key={row[xKey]} fill={!stacked && index !== activeIndex ? "hsl(var(--primary) / 0.32)" : color}
                    radius={stacked && topSeries[index] !== key ? 0 : [5, 5, 0, 0]} />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}