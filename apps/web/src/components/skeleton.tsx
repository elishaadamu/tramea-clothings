import React from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`tramea-skeleton block ${className}`} />;
}

export function PriceSkeleton({ widthClass = "w-16" }: { widthClass?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading live price"
      className={`tramea-skeleton inline-block h-[1em] align-middle ${widthClass}`}
    />
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="space-y-3">
          <Skeleton className="aspect-[3/4] w-full" />
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12 lg:px-10">
      <Skeleton className="mb-8 h-3 w-48" />
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <Skeleton className="aspect-[4/5] w-full" />
          <div className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="aspect-[3/4] w-full" />
            ))}
          </div>
        </div>
        <div className="space-y-5 lg:col-span-5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-10 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-8 w-32" />
          <div className="space-y-2 pt-4">
            <Skeleton className="h-3 w-20" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-20" />
              <Skeleton className="h-9 w-20" />
              <Skeleton className="h-9 w-20" />
            </div>
          </div>
          <Skeleton className="mt-6 h-12 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] px-6 py-14 lg:px-10 space-y-8">
      <div className="flex items-center gap-4 border-b border-[#e5ded3] pb-6">
        <Skeleton className="h-16 w-16 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-3 w-44" />
        </div>
      </div>
      <div className="flex gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-9 w-32" />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
