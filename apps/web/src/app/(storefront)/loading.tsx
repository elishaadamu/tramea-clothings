import React from "react";
import { ProductGridSkeleton, Skeleton } from "@/components/skeleton";

export default function StorefrontLoading() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-16 px-6 py-12 lg:px-10">
      <div className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="min-h-[420px] lg:col-span-5" />
        <Skeleton className="min-h-[420px] lg:col-span-7" />
      </div>
      <ProductGridSkeleton count={4} />
    </div>
  );
}
