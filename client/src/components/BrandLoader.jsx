import { Ticket } from 'lucide-react';

export function PageSplashLoader({ label = 'Loading CampusPass...' }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#0F172A]">
        <Ticket className="h-5 w-5" />
      </div>

      <div className="mt-4 text-center">
        <div className="text-sm font-semibold tracking-tight text-[#18181B]">CampusPass</div>
        <p className="mt-1 text-xs text-[#52525B]">{label}</p>
      </div>

      <div className="mt-4 h-1 w-40 overflow-hidden rounded-full bg-[#E4E4E7]">
        <div className="h-full rounded-full bg-[#0F172A] animate-loadingSweep" />
      </div>
    </div>
  );
}

export function TopProgressBar({ active }) {
  if (!active) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-[#E4E4E7]">
      <div className="h-full bg-[#0F172A] animate-loadingSweep" />
    </div>
  );
}

export function EventCardSkeleton({ count = 4 }) {
  return (
    <div className="divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="skeleton-shimmer h-4 w-24 rounded" />
              <div className="skeleton-shimmer h-4 w-20 rounded" />
            </div>
            <div className="skeleton-shimmer h-5 w-2/3 rounded" />
            <div className="skeleton-shimmer h-4 w-1/2 rounded" />
          </div>
          <div className="flex items-center gap-3">
            <div className="skeleton-shimmer h-8 w-24 rounded-md" />
            <div className="skeleton-shimmer h-8 w-28 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TicketSkeleton({ count = 2 }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col overflow-hidden rounded-lg border border-[#E4E4E7] bg-white sm:flex-row"
        >
          <div className="flex items-center justify-center border-b border-[#E4E4E7] bg-[#FAFAFA] p-6 sm:w-52 sm:border-b-0 sm:border-r">
            <div className="skeleton-shimmer h-36 w-36 rounded-md" />
          </div>
          <div className="flex-1 space-y-3 p-6">
            <div className="flex justify-between">
              <div className="skeleton-shimmer h-4 w-28 rounded" />
              <div className="skeleton-shimmer h-4 w-24 rounded" />
            </div>
            <div className="skeleton-shimmer h-6 w-2/3 rounded" />
            <div className="skeleton-shimmer h-4 w-1/2 rounded" />
            <div className="flex gap-2 pt-3">
              <div className="skeleton-shimmer h-8 w-24 rounded-md" />
              <div className="skeleton-shimmer h-8 w-24 rounded-md" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div key={idx} className="p-6">
          <div className="skeleton-shimmer h-3.5 w-24 rounded" />
          <div className="skeleton-shimmer mt-3 h-7 w-16 rounded" />
          <div className="skeleton-shimmer mt-2 h-3 w-28 rounded" />
        </div>
      ))}
    </div>
  );
}
