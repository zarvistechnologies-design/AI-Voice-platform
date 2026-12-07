export default function DashboardLoading() {
  return (
    <div
      className="dashboard-home-theme grid min-h-screen w-full bg-[#fafafa] lg:grid-cols-[248px_minmax(0,1fr)] dark:bg-[#09090b]"
      aria-busy="true"
      aria-label="Loading dashboard view"
    >
      <aside className="hidden border-r border-[#eaeaea] bg-white p-3 lg:block dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mb-5 h-8 w-28 animate-pulse rounded-md bg-[#f4f4f5] dark:bg-zinc-900" />
        <div className="grid gap-1.5">
          {Array.from({ length: 9 }, (_, index) => (
            <div
              key={index}
              className="h-9 animate-pulse rounded-md bg-[#f4f4f5] dark:bg-zinc-900"
            />
          ))}
        </div>
      </aside>
      <div className="min-w-0">
        <div className="h-12 border-b border-[#eaeaea] bg-white px-6 dark:border-zinc-800 dark:bg-zinc-950" />
        <div className="grid gap-4 p-6">
          <div className="h-7 w-44 animate-pulse rounded-md bg-[#eceef2] dark:bg-zinc-900" />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="h-24 animate-pulse rounded-xl border border-[#eaeaea] bg-white dark:border-zinc-800 dark:bg-zinc-900/60" />
            <div className="h-24 animate-pulse rounded-xl border border-[#eaeaea] bg-white dark:border-zinc-800 dark:bg-zinc-900/60" />
            <div className="h-24 animate-pulse rounded-xl border border-[#eaeaea] bg-white dark:border-zinc-800 dark:bg-zinc-900/60" />
          </div>
          <div className="h-64 animate-pulse rounded-xl border border-[#eaeaea] bg-white dark:border-zinc-800 dark:bg-zinc-900/60" />
        </div>
      </div>
    </div>
  );
}
