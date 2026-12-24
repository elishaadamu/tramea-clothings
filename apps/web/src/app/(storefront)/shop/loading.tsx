import React from "react";
import { ProductGridSkeleton, Skeleton } from "@/components/skeleton";

export default function ShopLoading() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-14 lg:px-10 space-y-10">
      <div className="space-y-3 border-b border-[#e5ded3] pb-8">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-11 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-9 w-28" />
        ))}
      </div>
      <ProductGridSkeleton count={8} />
    </div>
  );
}
