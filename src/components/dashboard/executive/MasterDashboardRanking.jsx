import { cn } from "@/lib/utils";
import { formatPremium } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterDashboardRanking({ title, icon: Icon, items, onSelect, selected, colorFor, actionTitle }) {
  const max = Math.max(0, ...items.map(({ value }) => value));
  return (
    <section aria-label={title} className="min-w-0 border-t border-border pt-5 sm:pt-6">
      <h2 className="flex items-center gap-2.5 font-heading text-xl font-semibold tracking-tight sm:text-2xl">
        <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" /> {title}
      </h2>
      {items.length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">Nenhum dado</p> : (
        <ol className="mt-4 divide-y divide-border">
          {items.map((item, index) => {
            const active = selected === item.name;
            return (
              <li key={item.name}>
                <button type="button" title={actionTitle?.(active)} aria-pressed={selected === undefined ? undefined : active} onClick={() => onSelect(item)}
                  className={cn("grid w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1.5 rounded-lg px-2 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[1.75rem_minmax(0,1fr)_auto] sm:gap-x-3 sm:px-3",
                    active ? "bg-primary/10 hover:bg-primary/15" : "hover:bg-muted/75")}>
                  <span aria-hidden="true" className={cn("font-heading text-base font-semibold tabular-nums", active || index === 0 ? "text-primary" : "text-muted-foreground")}>{String(index + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 break-words text-sm font-medium leading-snug">{item.name}</span>
                  <span className="whitespace-nowrap font-heading text-sm font-semibold tabular-nums sm:text-base">{formatPremium(item.value)}</span>
                  <span aria-hidden="true" className="col-span-2 col-start-2 block h-1 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-primary/70" style={{ width: `${max ? Math.max(0, item.value / max) * 100 : 0}%`, backgroundColor: colorFor?.(item.name) }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}