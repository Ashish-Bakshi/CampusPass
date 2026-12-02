import { Ticket } from 'lucide-react';

export function PageSplashLoader({ label = 'Loading CampusPass...' }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <div className="absolute inset-0 animate-ping rounded-3xl bg-indigo-500/20" />
        <div className="absolute inset-0 animate-spin rounded-3xl border-2 border-indigo-500/25 border-t-indigo-600 dark:border-t-indigo-400" />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
          <Ticket className="h-7 w-7" />
        </div>
      </div>

      <div className="mt-6 text-center">
        <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
          Campus<span className="text-indigo-600 dark:text-indigo-400">Pass</span>
        </div>
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      </div>

      <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-indigo-600 animate-loadingSweep" />
      </div>
    </div>
  );
}

export function TopProgressBar({ active }) {
  if (!active) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-indigo-100 dark:bg-slate-800">
      <div className="h-full bg-gradient-to-r from-indigo-600 via-violet-500 to-cyan-500 animate-loadingSweep" />
    </div>
  );
}

export function EventCardSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <div className="skeleton-shimmer h-6 w-28 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="skeleton-shimmer h-6 w-20 rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="skeleton-shimmer mt-4 h-6 w-4/5 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="skeleton-shimmer mt-3 h-4 w-full rounded bg-slate-100 dark:bg-slate-800/80" />
          <div className="skeleton-shimmer mt-2 h-4 w-2/3 rounded bg-slate-100 dark:bg-slate-800/80" />
          <div className="mt-5 space-y-2.5">
            <div className="skeleton-shimmer h-4 w-3/5 rounded bg-slate-100 dark:bg-slate-800/80" />
            <div className="skeleton-shimmer h-4 w-1/2 rounded bg-slate-100 dark:bg-slate-800/80" />
          </div>
          <div className="skeleton-shimmer mt-5 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800" />
          <div className="skeleton-shimmer mt-6 h-10 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export function TicketSkeleton({ count = 2 }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row"
        >
          <div className="flex items-center justify-center border-b border-dashed border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900/60 sm:w-56 sm:border-b-0 sm:border-r">
            <div className="skeleton-shimmer h-40 w-40 rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="flex-1 space-y-3 p-6">
            <div className="flex justify-between">
              <div className="skeleton-shimmer h-5 w-28 rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="skeleton-shimmer h-5 w-24 rounded-full bg-slate-200 dark:bg-slate-800" />
            </div>
            <div className="skeleton-shimmer h-6 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="skeleton-shimmer h-4 w-1/2 rounded bg-slate-100 dark:bg-slate-800/80" />
            <div className="skeleton-shimmer h-14 w-full rounded-xl bg-slate-100 dark:bg-slate-800/80" />
            <div className="flex gap-2 pt-2">
              <div className="skeleton-shimmer h-8 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="skeleton-shimmer h-8 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="skeleton-shimmer h-3.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="skeleton-shimmer mt-3 h-8 w-20 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="skeleton-shimmer mt-2 h-3 w-32 rounded bg-slate-100 dark:bg-slate-800/70" />
        </div>
      ))}
    </div>
  );
}
