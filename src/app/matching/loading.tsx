export default function MatchingLoading() {
  return (
    <div className="space-y-6 motion-safe:animate-pulse" aria-busy="true" aria-label="Memuat Smart Matching B2B">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="h-8 w-56 rounded-[8px] bg-muted" />
          <div className="h-3.5 w-80 max-w-full rounded bg-muted/70" />
        </div>
        <div className="h-9 w-48 rounded-[8px] bg-muted" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="modern-card p-5 space-y-4">
            <div className="h-5 w-56 rounded bg-muted" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-10 rounded bg-muted/70" />
              <div className="h-10 rounded bg-muted/70" />
              <div className="h-10 rounded bg-muted/70" />
            </div>
            <div className="h-2 w-full rounded-full bg-muted" />
          </div>
        ))}
      </div>

      <div className="h-20 w-full rounded-[12px] border border-border-subtle bg-primary-soft/45" />

      <div className="modern-card p-5 space-y-3">
        <div className="h-5 w-72 rounded bg-muted" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 w-full rounded-[10px] bg-muted/65" />
        ))}
      </div>
    </div>
  );
}
