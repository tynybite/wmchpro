export default function DashboardLoading() {
  return (
    <div>
      {/* Header skeleton */}
      <div className="mb-8">
        <div className="h-8 w-48 bg-surface-2 rounded animate-pulse" />
        <div className="h-4 w-72 bg-surface-2 rounded animate-pulse mt-2" />
      </div>

      {/* Stats Grid skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-surface rounded-xl border border-border p-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="h-4 w-20 bg-surface-2 rounded animate-pulse" />
                <div className="h-7 w-14 bg-surface-2 rounded animate-pulse mt-2" />
                <div className="h-3 w-24 bg-surface-2 rounded animate-pulse mt-3" />
              </div>
              <div className="w-10 h-10 rounded-lg bg-surface-2 animate-pulse" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row 1 skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-surface rounded-xl border border-border p-5 h-[300px] animate-pulse">
            <div className="h-5 w-32 bg-surface-2 rounded mb-4" />
            <div className="h-[220px] bg-surface-2 rounded" />
          </div>
        ))}
      </div>

      {/* Charts Row 2 skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-6 mb-8">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-surface rounded-xl border border-border p-5 h-[300px] animate-pulse">
            <div className="h-5 w-32 bg-surface-2 rounded mb-4" />
            <div className="h-[220px] bg-surface-2 rounded" />
          </div>
        ))}
      </div>

      {/* Quick Actions skeleton */}
      <div className="bg-surface rounded-xl border border-border p-6">
        <div className="h-6 w-32 bg-surface-2 rounded animate-pulse mb-4" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 p-4 rounded-lg border border-border">
              <div className="w-5 h-5 bg-surface-2 rounded animate-pulse" />
              <div className="flex-1">
                <div className="h-4 w-24 bg-surface-2 rounded animate-pulse" />
                <div className="h-3 w-40 bg-surface-2 rounded animate-pulse mt-1" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
