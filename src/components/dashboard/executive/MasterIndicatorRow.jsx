import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export default function MasterIndicatorRow({ label, items }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 border-t border-border lg:grid-cols-4">
      {items.map(({ label, qualifier, value, icon: Icon, to, tone, percent }) => (
        <Link key={label} to={to} title={`Abrir ${label}`}
          className="min-w-0 border-border px-3.5 py-3 transition-colors even:border-l hover:bg-muted focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&:nth-child(n+3)]:border-t sm:px-5 lg:[&:nth-child(n+2)]:border-l lg:[&:nth-child(n+3)]:border-t-0">
          <span className="flex items-start gap-2 text-xs font-medium leading-snug text-muted-foreground sm:text-[13px]">
            <Icon className={cn("mt-px size-4 shrink-0", tone)} aria-hidden="true" />
            <span>{label}{qualifier && <span className="text-xs font-normal"> {qualifier}</span>}</span>
          </span>
          <span className={cn("mt-1 block break-words font-heading text-lg font-semibold leading-tight tracking-tight tabular-nums sm:text-2xl xl:text-[1.75rem]", tone)}>{value}</span>
          {percent != null && <span className="mt-2 block h-1 max-w-24 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
          </span>}
        </Link>
      ))}
    </div>
  );
}