export function Skeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite" aria-label="Loading weather">
      <div className="card p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="animate-shimmer h-8 w-48 rounded-xl bg-sky-300/10" />
            <div className="animate-shimmer h-4 w-32 rounded-lg bg-sky-300/[0.07]" />
          </div>
          <div className="animate-shimmer h-7 w-36 rounded-full bg-sky-300/[0.07]" />
        </div>
        <div className="mt-8 flex items-center justify-between gap-4">
          <div className="space-y-3">
            <div className="animate-shimmer h-20 w-40 rounded-2xl bg-sky-300/10 sm:h-24 sm:w-48" />
            <div className="animate-shimmer h-5 w-36 rounded-lg bg-sky-300/[0.08]" />
            <div className="animate-shimmer h-4 w-48 rounded-lg bg-sky-300/[0.06]" />
          </div>
          <div className="animate-shimmer h-28 w-28 rounded-full bg-sky-300/[0.08] sm:h-36 sm:w-36" />
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="animate-shimmer h-[70px] rounded-2xl border border-sky-200/10 bg-sky-300/[0.04]" />
          ))}
        </div>
      </div>

      <div className="card p-6 sm:p-8">
        <div className="animate-shimmer h-6 w-40 rounded-lg bg-sky-300/10" />
        <div className="mt-5 flex gap-2 overflow-hidden">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="animate-shimmer h-36 w-[68px] shrink-0 rounded-2xl bg-sky-300/[0.06]" />
          ))}
        </div>
      </div>

      <div className="card p-6 sm:p-8">
        <div className="animate-shimmer h-6 w-36 rounded-lg bg-sky-300/10" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="animate-shimmer h-10 rounded-xl bg-sky-300/[0.05]" />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading weather data…</span>
    </div>
  );
}
