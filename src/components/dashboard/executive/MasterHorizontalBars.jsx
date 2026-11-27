import { cn } from "@/lib/utils";

export default function MasterHorizontalBars({ data, formatValue, colorFor }) {
  const min = Math.min(0, ...data.map(({ value }) => value));
  const max = Math.max(0, ...data.map(({ value }) => value));
  const percent = (value) => ((value - min) / (max - min || 1)) * 100;
  const origin = percent(0);

  return (
    <ul className="divide-y divide-border">
      {data.map(({ label, value }, index) => {
        const end = percent(value);
        const color = colorFor?.(label);
        return (
          <li key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3.5 sm:grid-cols-[minmax(0,1.15fr)_minmax(3rem,1fr)_auto] sm:gap-x-4">
            <span className="min-w-0 break-words text-sm font-medium leading-snug">{label}</span>
            <span aria-hidden="true" className="relative col-span-2 row-start-2 block h-3.5 rounded-sm bg-muted sm:col-span-1 sm:col-start-2 sm:row-start-1">
              <span className={cn("absolute inset-y-0 rounded-sm", index === 0 ? "bg-primary" : "bg-primary/[0.36]")}
                style={{ left: `${Math.min(origin, end)}%`, width: `${Math.abs(end - origin)}%`, backgroundColor: color }} />
              {min < 0 && <span className="absolute -inset-y-0.5 w-px bg-muted-foreground/40" style={{ left: `${origin}%` }} />}
            </span>
            <span className="col-start-2 row-start-1 whitespace-nowrap text-right font-heading text-sm font-semibold tabular-nums sm:col-start-3">{formatValue(value)}</span>
          </li>
        );
      })}
    </ul>
  );
}