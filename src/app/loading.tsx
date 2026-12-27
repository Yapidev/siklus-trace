export default function DashboardLoading() {
  return (
    <div className="space-y-6 motion-safe:animate-pulse" aria-busy="true" aria-label="Memuat Dashboard">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="h-8 w-72 rounded-[8px] bg-muted" />
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-[8px] bg-muted" />
          <div className="h-9 w-28 rounded-[8px] bg-muted" />
          <div className="h-9 w-32 rounded-[8px] bg-primary/25" />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 lg:gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="modern-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-28 rounded bg-muted" />
                <div className="h-8 w-8 rounded-[8px] bg-primary-soft" />
              </div>
              <div className="space-y-1.5">
                <div className="h-7 w-24 rounded bg-muted" />
                <div className="h-3 w-36 rounded bg-muted/80" />
              </div>
            </div>
          ))}
        </div>
        <div className="h-3.5 w-3/4 max-w-2xl rounded bg-muted/80" />
      </div>

      {/* Chart & Pipeline */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="modern-card lg:col-span-7 p-5 space-y-4">
          <div className="h-5 w-56 rounded bg-muted" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between">
                <div className="h-4 w-24 rounded bg-muted" />
                <div className="h-4 w-32 rounded bg-muted" />
              </div>
              <div className="h-2.5 w-full rounded-[4px] bg-muted" />
            </div>
          ))}
        </div>
        <div className="modern-card lg:col-span-5 p-5 space-y-3">
          <div className="h-5 w-44 rounded bg-muted" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between py-1">
              <div className="h-6 w-28 rounded-full bg-muted" />
              <div className="h-4 w-24 rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>

      {/* Surabaya Baseline */}
      <div className="modern-card p-5 space-y-3.5">
        <div className="h-5 w-64 rounded bg-muted" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-[10px] border border-border-subtle bg-muted/45" />
          ))}
        </div>
      </div>

      {/* Ledger */}
      <div className="modern-card p-5 space-y-3">
        <div className="h-5 w-52 rounded bg-muted" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-10 w-full rounded bg-muted/70" />
        ))}
      </div>
    </div>
  );
}
