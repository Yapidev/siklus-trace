export default function InputBatchLoading() {
  return (
    <div className="space-y-6 motion-safe:animate-pulse" aria-busy="true" aria-label="Memuat Input Batch">
      <div className="h-8 w-80 max-w-full rounded-[8px] bg-muted" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="modern-card lg:col-span-7 p-6 space-y-5">
          <div className="h-5 w-48 rounded bg-muted" />
          <div className="h-10 w-full rounded-[8px] bg-muted" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 rounded-[8px] bg-muted/80" />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 rounded-[8px] bg-muted/80" />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-10 rounded-[8px] bg-muted" />
            <div className="h-10 rounded-[8px] bg-muted" />
          </div>
        </div>

        <div className="modern-card lg:col-span-5 p-6 space-y-4">
          <div className="h-5 w-40 rounded bg-muted" />
          <div className="mx-auto h-44 w-44 rounded-[12px] bg-muted" />
          <div className="h-16 w-full rounded-[10px] bg-muted/70" />
        </div>
      </div>

      <div className="modern-card p-5 space-y-3">
        <div className="h-5 w-52 rounded bg-muted" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-10 w-full rounded bg-muted/70" />
        ))}
      </div>
    </div>
  );
}
