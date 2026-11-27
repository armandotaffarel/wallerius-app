import { cn } from "@/lib/utils";
import { formatPremium } from "@/components/dashboard/executive/dashboardPresentation";

export default function MasterDashboardRanking({ title, icon: Icon, items, onSelect, selected, colorFor, actionTitle }) {
  const max = Math.max(0, ...items.map(({ value }) => value));
  return (
    <section aria-label={title} className="dashboard-panel p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-heading text-base font-semibold leading-tight">
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /> {title}
      </h2>
      {items.length === 0 ? <p className="mt-3 rounded-md border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">Nenhum dado</p> : (
        <ol className="mt-3 divide-y divide-border">
          {items.map((item, index) => {
            const active = selected === item.name;
            return (
              <li key={item.name}>
                <button type="button" title={actionTitle?.(active)} aria-pressed={selected === undefined ? undefined : active} onClick={() => onSelect(item)}
                  className={cn("grid min-h-12 w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1.5 rounded-md px-1.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    active ? "bg-primary/10 text-primary hover:bg-primary/15" : "hover:bg-muted")}>
                  <span aria-hidden="true" className="text-xs tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                  <span title={item.name} className="min-w-0 break-words text-[13px] font-medium leading-snug">{item.name}</span>
                  <span className="whitespace-nowrap text-right text-[13px] font-semibold tabular-nums">{formatPremium(item.value)}</span>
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