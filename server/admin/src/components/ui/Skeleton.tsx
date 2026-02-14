import { cn } from '../../utils/cn';

interface SkeletonProps {
  className?: string;
}

/**
 * Animated placeholder for loading states.
 * Use className to set width, height, and border-radius.
 */
export default function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        'animate-pulse bg-background-secondary rounded',
        className
      )}
    />
  );
}

/** Skeleton shaped like a stat card */
export function StatCardSkeleton() {
  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-border">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <Skeleton className="h-4 w-24 mb-3" />
          <Skeleton className="h-8 w-16" />
        </div>
        <Skeleton className="w-12 h-12 rounded-lg" />
      </div>
    </div>
  );
}

/** Skeleton for the calendar grid */
export function CalendarGridSkeleton({ columns = 4 }: { columns?: number }) {
  return (
    <div className="flex-1 bg-white rounded-lg border border-border overflow-hidden">
      {/* Header row */}
      <div className="flex border-b border-border">
        <div className="w-16 shrink-0 border-r border-border" />
        {Array.from({ length: columns }).map((_, i) => (
          <div key={i} className="flex-1 p-3 border-r border-border last:border-r-0">
            <Skeleton className="h-5 w-20 mx-auto" />
          </div>
        ))}
      </div>
      {/* Time rows */}
      {Array.from({ length: 8 }).map((_, row) => (
        <div key={row} className="flex border-b border-border last:border-b-0">
          <div className="w-16 shrink-0 p-2 border-r border-border">
            <Skeleton className="h-4 w-10" />
          </div>
          {Array.from({ length: columns }).map((_, col) => (
            <div key={col} className="flex-1 h-12 p-1 border-r border-border last:border-r-0">
              {/* Randomly show some booking skeletons */}
              {(row + col) % 3 === 0 && (
                <Skeleton className="h-full w-full rounded" />
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Skeleton for info cards */
export function CardSkeleton() {
  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-border">
      <Skeleton className="h-5 w-32 mb-4" />
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-20" />
      </div>
    </div>
  );
}
