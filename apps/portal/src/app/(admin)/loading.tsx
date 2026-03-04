export default function AdminLoading() {
  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center space-y-4">
      <div className="relative flex h-16 w-16 items-center justify-center">
        {/* Outer spinning ring */}
        <div className="absolute inset-0 rounded-full border-t-2 border-r-2 border-primary-500 animate-spin" />
        {/* Inner pulsing circle */}
        <div className="h-8 w-8 rounded-full bg-primary-100 animate-pulse" />
      </div>

      <div className="text-center space-y-1">
        <h2 className="text-lg font-semibold text-foreground">Building Your Portal</h2>
        <p className="text-sm text-muted animate-pulse">Loading data and applying role permissions...</p>
      </div>

      {/* Simplified Skeleton Grid */}
      <div className="w-full max-w-4xl mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 px-6 opacity-40">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-surface rounded-xl border border-border p-5 h-[104px] animate-pulse">
            <div className="h-4 w-24 bg-surface-2 rounded mb-3" />
            <div className="h-8 w-16 bg-surface-2 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
