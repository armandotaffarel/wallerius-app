export default function MasterDashboardSkeleton() {
  return (
    <div role="status" aria-label="Carregando Dashboard Geral" className="master-dashboard mx-auto w-full max-w-[1760px] space-y-8 pt-1 lg:px-4">
      <div aria-hidden="true" className="space-y-8 motion-safe:animate-pulse">
        <div className="space-y-3 border-b border-border pb-5">
          <div className="h-10 w-56 max-w-full rounded-md bg-muted" />
          <div className="h-4 w-72 max-w-full rounded-md bg-muted" />
        </div>
        <div className="h-16 rounded-xl bg-muted" />
        <div className="grid gap-8 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="space-y-6 rounded-3xl bg-dashboard-hero p-6 sm:p-9">
            <div className="h-4 w-36 rounded-md bg-dashboard-hero-foreground/20" />
            <div className="h-16 w-3/4 rounded-md bg-dashboard-hero-foreground/20" />
            <div className="grid grid-cols-3 gap-3 border-t border-dashboard-hero-foreground/20 pt-5">
              {[1, 2, 3].map((item) => <div key={item} className="h-11 rounded-md bg-dashboard-hero-foreground/20" />)}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((item) => <div key={item} className="h-24 rounded-xl bg-muted" />)}
          </div>
        </div>
        <div className="h-72 rounded-3xl bg-muted" />
      </div>
    </div>
  );
}