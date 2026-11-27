export default function MasterDashboardSkeleton() {
  return (
    <div role="status" aria-label="Carregando Dashboard Geral" className="master-dashboard mx-auto w-full max-w-[120rem] space-y-5 lg:px-2">
      <div aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-md bg-muted" />
          <div className="h-4 w-64 max-w-full rounded-md bg-muted" />
          <div className="h-9 w-72 max-w-full rounded-md bg-card" />
        </div>
        <div className="dashboard-panel">
          <div className="h-11 border-b border-border px-5 py-4"><div className="h-3 w-24 rounded bg-muted" /></div>
          <div className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="space-y-2 bg-card px-4 py-3">
              <div className="h-3 w-3/4 max-w-32 rounded bg-muted" />
              <div className="h-6 w-2/3 max-w-28 rounded bg-muted" />
            </div>)}
          </div>
        </div>
        <div className="dashboard-panel space-y-4 p-4 sm:p-5">
          <div className="h-5 w-48 rounded bg-muted" />
          <div className="h-9 w-2/3 rounded bg-muted" />
          <div className="h-60 rounded bg-muted md:h-72" />
        </div>
      </div>
    </div>
  );
}