"use client";

// ─── Base Skeleton ────────────────────────────────────────────────────────────

function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      className={`bg-surface-container rounded-lg animate-pulse ${className}`}
      aria-hidden="true"
    />
  );
}

// ─── KPI Row Skeleton ─────────────────────────────────────────────────────────

export function KpiRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={`grid gap-4 grid-cols-2 md:grid-cols-${count}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-surface border border-outline-variant rounded-xl p-4 flex items-center gap-3 shadow-sm">
          <SkeletonBlock className="w-10 h-10 rounded-lg flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="h-3 w-16" />
            <SkeletonBlock className="h-6 w-10" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Card List Skeleton ───────────────────────────────────────────────────────

export function CardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Chargement…">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-surface border border-outline-variant rounded-xl p-4">
          <div className="flex items-start gap-3">
            <SkeletonBlock className="w-10 h-10 rounded-full flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <SkeletonBlock className="h-4 w-[45%]" />
              <SkeletonBlock className="h-3 w-[65%]" />
              <SkeletonBlock className="h-3 w-[30%]" />
            </div>
            <SkeletonBlock className="w-14 h-6 rounded-full flex-shrink-0" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Table Skeleton ───────────────────────────────────────────────────────────

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
      <div className="bg-surface-container px-4 py-3 flex gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonBlock key={i} className="h-3 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="border-t border-outline-variant px-4 py-3 flex gap-4 items-center">
          <SkeletonBlock className="w-8 h-8 rounded-full flex-shrink-0" />
          {Array.from({ length: cols - 1 }).map((_, j) => (
            <SkeletonBlock key={j} className={`h-3 flex-1 ${j % 2 === 0 ? "w-2/5" : "w-3/5"}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── Dashboard Card Skeleton ──────────────────────────────────────────────────

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <KpiRowSkeleton count={4} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-surface border border-outline-variant rounded-xl p-4 h-[280px]" />
        <div className="bg-surface border border-outline-variant rounded-xl p-4 h-[280px]" />
      </div>
    </div>
  );
}
