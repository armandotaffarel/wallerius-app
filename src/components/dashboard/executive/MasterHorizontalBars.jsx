export default function MasterHorizontalBars({ data, formatValue, colorFor }) {
  const min = Math.min(0, ...data.map(({ value }) => value));
  const max = Math.max(0, ...data.map(({ value }) => value));
  const percent = (value) => ((value - min) / (max - min || 1)) * 100;
  const origin = percent(0);

  return (
    <ul className="divide-y divide-border">
      {data.map(({ label, value }) => {
        const end = percent(value);
        const color = colorFor?.(label);
        return (
          <li key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[minmax(0,1fr)_minmax(2.5rem,1fr)_minmax(7rem,auto)]">
            <span title={label} className="min-w-0 break-words text-sm font-medium leading-snug md:line-clamp-2">{label}</span>
            <span aria-hidden="true" className="relative col-span-2 row-start-2 block h-3 rounded-full bg-muted md:col-span-1 md:col-start-2 md:row-start-1">
              <span className="absolute inset-y-0 rounded-full bg-primary" style={{ left: `${Math.min(origin, end)}%`, width: `${Math.abs(end - origin)}%`, backgroundColor: color }} />
              {min < 0 && <span className="absolute -inset-y-0.5 w-px bg-muted-foreground/50" style={{ left: `${origin}%` }} />}
            </span>
            <span className="col-start-2 row-start-1 whitespace-nowrap text-right text-[13px] font-semibold tabular-nums md:col-start-3">{formatValue(value)}</span>
          </li>
        );
      })}
    </ul>
  );
}