"use client";

import React, { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

export function CatalogSearchBar({
  basePath,
  initialQuery = "",
  currentParams,
  placeholder = "Live search pieces...",
}: {
  basePath: string;
  initialQuery?: string;
  currentParams: { sort?: string; min?: string; max?: string; stock?: string };
  placeholder?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();
  const mountedRef = useRef(false);

  useEffect(() => {
    setValue(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      const trimmed = value.trim();
      if (trimmed === initialQuery.trim()) return;
      const merged = new URLSearchParams();
      if (trimmed) merged.set("q", trimmed);
      if (currentParams.sort) merged.set("sort", currentParams.sort);
      if (currentParams.min) merged.set("min", currentParams.min);
      if (currentParams.max) merged.set("max", currentParams.max);
      if (currentParams.stock) merged.set("stock", currentParams.stock);
      const qs = merged.toString();
      const nextUrl = qs ? `${basePath}?${qs}` : basePath;
      startTransition(() => {
        router.replace(nextUrl, { scroll: false });
      });
    }, 260);
    return () => window.clearTimeout(timer);
  }, [value, initialQuery, basePath, currentParams.sort, currentParams.min, currentParams.max, currentParams.stock, router]);

  return (
    <div className="relative flex w-full max-w-sm items-center border border-[#b5aa9a] bg-white px-3 py-1.5">
      <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#635a52]" />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label="Live search catalog"
        className="w-full bg-transparent text-xs text-[#161311] placeholder:text-[#635a52] focus:outline-none"
      />
      {isPending && (
        <span className="ml-2 shrink-0 text-[10px] text-[#635a52]">...</span>
      )}
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setValue("")}
          className="ml-1.5 shrink-0 text-[#635a52] hover:text-[#161311]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
