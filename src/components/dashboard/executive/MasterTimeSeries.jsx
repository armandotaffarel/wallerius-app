import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { cn } from "@/lib/utils";

const tick = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };
const tooltip = {
  background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12,
  fontSize: 13, boxShadow: "0 8px 24px hsl(var(--foreground) / 0.08)",
};

export default function MasterTimeSeries({ data, xKey, series, label, formatValue, formatAxis, stacked = false, className }) {
  return (
    <div className="max-w-full overflow-x-auto pb-1">
      <div className={cn("h-72", className)} style={{ minWidth: Math.max(270, data.length * 46 + 84) }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={50}>
          <BarChart data={data} accessibilityLayer aria-label={label} barCategoryGap="28%" margin={{ top: 10, right: 14, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 5" vertical={false} />
            <XAxis dataKey={xKey} tick={tick} tickLine={false} axisLine={false} tickMargin={10} interval={0} />
            <YAxis width={88} tick={tick} tickLine={false} axisLine={false} tickMargin={8} tickFormatter={formatAxis} />
            <Tooltip
              formatter={(v) => formatValue(Number(v))}
              cursor={{ fill: "hsl(var(--muted) / 0.65)" }}
              contentStyle={tooltip}
              itemStyle={{ color: "hsl(var(--foreground))" }}
              labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600, marginBottom: 4 }}
            />
            {series.map(({ key, name, color }) => (
              <Bar key={key} dataKey={key} name={name} fill={color} stackId={stacked ? "premio" : undefined}
                maxBarSize={stacked ? 64 : 56} radius={stacked ? 0 : [6, 6, 0, 0]}
                stroke={stacked ? "hsl(var(--card))" : undefined} strokeWidth={stacked ? 1 : 0}
                isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}