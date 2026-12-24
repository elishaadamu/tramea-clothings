"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { ProductCard, type ProductCardData } from "./product-card";
import { useAffinity } from "./affinity-provider";
import { ProductGridSkeleton } from "./skeleton";

export function PersonalizedShelf({
  eyebrow = "Picked For You",
  heading = "Inspired by Your Browsing",
  subtitle,
  excludeIds = [],
  limit = 4,
  fallbackItems,
  surfaceClassName = "border-t border-[#e5ded3] bg-[#f1ede6]",
  compact = false,
}: {
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
  excludeIds?: string[];
  limit?: number;
  fallbackItems?: ProductCardData[];
  surfaceClassName?: string;
  compact?: boolean;
}) {
  const { hydrated, hasSignals, getTopProductIds, getTopCategories, rank, clear } = useAffinity();
  const [fetched, setFetched] = useState<ProductCardData[] | null>(null);
  const [loading, setLoading] = useState(false);

  const excludeKey = excludeIds.join(",");
  const topIds = useMemo(
    () => (hydrated && hasSignals ? getTopProductIds(limit * 2, excludeIds) : []),
    [hydrated, hasSignals, getTopProductIds, limit, excludeKey] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const topCategories = useMemo(
    () => (hydrated && hasSignals ? getTopCategories(3) : []),
    [hydrated, hasSignals, getTopCategories]
  );

  const queryKey = `${topIds.join(",")}|${topCategories.join(",")}|${excludeKey}|${limit}`;

  useEffect(() => {
    if (!hydrated || !hasSignals || (topIds.length === 0 && topCategories.length === 0)) {
      setFetched(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const qs = new URLSearchParams();
    if (topIds.length > 0) qs.set("ids", topIds.join(","));
    if (topCategories.length > 0) qs.set("categories", topCategories.join(","));
    if (excludeIds.length > 0) qs.set("exclude", excludeIds.join(","));
    qs.set("limit", String(limit));

    fetch(`/api/recommendations?${qs.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items?: ProductCardData[] }) => {
        setFetched(Array.isArray(data.items) ? data.items : []);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name !== "AbortError") {
          setFetched([]);
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [hydrated, hasSignals, queryKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const itemsToDisplay = useMemo(() => {
    const excludedSet = new Set(excludeIds);
    const baseFallback = (fallbackItems ?? []).filter((p) => !excludedSet.has(p.id));

    if (!hydrated || !hasSignals) {
      return baseFallback.slice(0, limit);
    }

    // Merge server-fetched high-affinity picks first, then fill with ranked fallbacks
    const merged: ProductCardData[] = [];
    const seen = new Set<string>(excludedSet);

    if (fetched && fetched.length > 0) {
      for (const item of fetched) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
        if (merged.length >= limit) break;
      }
    }

    if (merged.length < limit && baseFallback.length > 0) {
      for (const item of rank(baseFallback)) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
        if (merged.length >= limit) break;
      }
    }

    return merged.slice(0, limit);
  }, [hydrated, hasSignals, fetched, fallbackItems, excludeKey, limit, rank]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hide pure personalization shelf when shopper has no browsing history yet
  if (!fallbackItems) {
    if (!hydrated || !hasSignals) return null;
    if (!loading && itemsToDisplay.length === 0) return null;
  } else if (itemsToDisplay.length === 0 && !loading) {
    return null;
  }

  return (
    <section className={surfaceClassName}>
      <div
        className={
          compact
            ? "mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-10"
            : "mx-auto max-w-[1400px] px-4 py-14 sm:px-6 sm:py-16 lg:px-10"
        }
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#8e6e3f]">
              {eyebrow}
            </p>
            <h2
              className={`mt-1.5 font-serif font-normal text-[#161311] ${
                compact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"
              }`}
            >
              {heading}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs font-light text-[#635a52]">{subtitle}</p>
            )}
          </div>

          {hydrated && hasSignals && (
            <button
              type="button"
              onClick={clear}
              className="inline-flex items-center gap-1.5 border border-[#d6cec2] bg-white px-3 py-1.5 text-[10px] font-normal uppercase tracking-[0.14em] text-[#635a52] transition hover:border-[#161311] hover:text-[#161311]"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.4} />
              Reset Picks
            </button>
          )}
        </div>

        {loading && itemsToDisplay.length === 0 ? (
          <div className="mt-6">
            <ProductGridSkeleton count={Math.min(limit, 4)} />
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4">
            {itemsToDisplay.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
