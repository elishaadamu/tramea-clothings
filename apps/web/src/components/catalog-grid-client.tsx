"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ProductCard, type ProductCardData } from "./product-card";
import { DESKTOP_PAGE_SIZE, DesktopPagination } from "./desktop-pagination";
import { useAffinity } from "./affinity-provider";
import { interleaveProductsByCategory } from "@/lib/catalog-mix";

export function CatalogGridClient({
  products,
  activeSort,
  categorySlug,
  initialPage = 1,
}: {
  products: ProductCardData[];
  activeSort?: string;
  categorySlug?: string;
  initialPage?: number;
}) {
  const { hydrated, hasSignals, rank, getTopProductIds } = useAffinity();
  const gridTopRef = useRef<HTMLDivElement | null>(null);
  const totalPages = Math.max(1, Math.ceil(products.length / DESKTOP_PAGE_SIZE));
  const [currentPage, setCurrentPage] = useState(() =>
    Math.min(Math.max(1, initialPage), totalPages)
  );

  // Reset to page 1 when the catalog slice changes (category/search/filter)
  useEffect(() => {
    setCurrentPage(Math.min(Math.max(1, initialPage), totalPages));
  }, [initialPage, totalPages, categorySlug]);

  const orderedProducts = useMemo(() => {
    const isExplicitSort =
      activeSort === "price-asc" ||
      activeSort === "price-desc" ||
      activeSort === "title-asc" ||
      activeSort === "bestseller" ||
      activeSort === "newest";

    if (isExplicitSort) return products;

    if (categorySlug) {
      return hydrated && hasSignals
        ? rank(products, { boostCategory: categorySlug })
        : products;
    }

    if (hydrated && hasSignals) {
      const topIds = getTopProductIds(4);
      const byId = new Map(products.map((p) => [p.id, p]));
      const pinned: ProductCardData[] = [];
      const pinnedSet = new Set<string>();
      for (const id of topIds) {
        const match = byId.get(id);
        if (match && !pinnedSet.has(match.id)) {
          pinned.push(match);
          pinnedSet.add(match.id);
        }
      }
      const rest = products.filter((p) => !pinnedSet.has(p.id));
      return [...pinned, ...interleaveProductsByCategory(rank(rest))];
    }

    return interleaveProductsByCategory(products);
  }, [products, activeSort, hydrated, hasSignals, rank, getTopProductIds, categorySlug]);

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * DESKTOP_PAGE_SIZE;
  const endIdx = startIdx + DESKTOP_PAGE_SIZE;

  function handlePageChange(nextPage: number) {
    setCurrentPage(nextPage);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextPage <= 1) url.searchParams.delete("page");
      else url.searchParams.set("page", String(nextPage));
      window.history.replaceState(null, "", url.toString());
    }
    gridTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div ref={gridTopRef} className="scroll-mt-24">
      {!activeSort && hydrated && hasSignals && (
        <p className="mt-6 text-[11px] font-light text-[#786f66]">
          Sorted for you based on pieces you&apos;ve recently explored.
        </p>
      )}

      <div className="mt-8 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:mt-10 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
        {orderedProducts.map((product, idx) => {
          const visibleOnDesktop = idx >= startIdx && idx < endIdx;
          return (
            <div key={product.id} className={visibleOnDesktop ? "" : "lg:hidden"}>
              <ProductCard product={product} />
            </div>
          );
        })}
      </div>

      {/* Desktop-only pagination: 20 products per page; mobile & tablet show all items */}
      <DesktopPagination
        currentPage={safePage}
        totalItems={orderedProducts.length}
        pageSize={DESKTOP_PAGE_SIZE}
        onPageChange={handlePageChange}
      />
    </div>
  );
}
