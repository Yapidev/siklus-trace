export default function PassportLoading() {
  return (
    <div className="space-y-6 motion-safe:animate-pulse" aria-busy="true" aria-label="Memuat Paspor Material">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="h-8 w-80 max-w-full rounded-[8px] bg-muted" />
        <div className="h-9 w-full sm:w-64 rounded-[8px] bg-muted" />
      </div>

      <div className="rounded-[12px] border border-border-subtle bg-muted/40 p-5 space-y-3">
        <div className="h-5 w-56 rounded bg-muted" />
        <div className="h-4 w-3/4 rounded bg-muted/80" />
        <div className="flex flex-wrap gap-2 pt-2">
          <div className="h-9 w-48 rounded-[8px] bg-primary/25" />
          <div className="h-9 w-56 rounded-[8px] bg-muted" />
        </div>
      </div>

      <div className="modern-card p-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
        <div className="lg:col-span-9 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="h-[130px] w-full sm:w-52 rounded-[10px] bg-muted" />
            <div className="flex-1 space-y-2.5">
              <div className="h-6 w-48 rounded bg-muted" />
              <div className="h-4 w-64 rounded bg-muted/80" />
              <div className="h-3.5 w-72 rounded bg-muted/70" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 rounded-[8px] bg-muted/70" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-3 flex justify-center">
          <div className="h-40 w-40 rounded-[12px] bg-muted" />
        </div>
      </div>

      <div className="modern-card p-5 space-y-3">
        <div className="h-5 w-56 rounded bg-muted" />
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-[10px] bg-muted/70" />
          ))}
        </div>
      </div>
    </div>
  );
}
