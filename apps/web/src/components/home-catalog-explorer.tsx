"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { ProductCard, type ProductCardData } from "./product-card";
import { DESKTOP_PAGE_SIZE, DesktopPagination } from "./desktop-pagination";
import { useAffinity } from "./affinity-provider";
import { interleaveProductsByCategory } from "@/lib/catalog-mix";

export interface HomeCategoryOption {
  id: string;
  name: string;
  slug: string;
  count: number;
}

type CollectionFilter = "ALL" | "NEW" | "BESTSELLER" | "FEATURED";
type SortOption = "recommended" | "newest" | "bestseller" | "price-asc" | "price-desc" | "title-asc";

export function HomeCatalogExplorer({
  products,
  categories,
}: {
  products: ProductCardData[];
  categories: HomeCategoryOption[];
}) {
  const { hydrated, hasSignals, rank, getTopProductIds, clear } = useAffinity();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [collection, setCollection] = useState<CollectionFilter>("ALL");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("recommended");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const counts = useMemo(() => {
    const byCat = new Map<string, number>();
    let newCount = 0;
    let bestCount = 0;
    let featuredCount = 0;
    let inStockCount = 0;

    for (const p of products) {
      byCat.set(p.categorySlug, (byCat.get(p.categorySlug) ?? 0) + 1);
      if (p.isNewArrival) newCount++;
      if (p.isBestseller) bestCount++;
      if (p.isFeatured) featuredCount++;
      if (p.inStock) inStockCount++;
    }

    return { byCat, newCount, bestCount, featuredCount, inStockCount };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const min = minPrice.trim() ? Number(minPrice) : null;
    const max = maxPrice.trim() ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      if (selectedCategory !== "ALL" && p.categorySlug !== selectedCategory) return false;
      if (collection === "NEW" && !p.isNewArrival) return false;
      if (collection === "BESTSELLER" && !p.isBestseller) return false;
      if (collection === "FEATURED" && !p.isFeatured) return false;
      if (inStockOnly && !p.inStock) return false;

      const pVal = Number(p.basePrice);
      if (min !== null && Number.isFinite(min) && pVal < min) return false;
      if (max !== null && Number.isFinite(max) && pVal > max) return false;

      if (q) {
        const hay = `${p.title} ${p.subtitle ?? ""} ${p.categoryName} ${p.sku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    const categoryOrder = categories.map((c) => c.slug);
    switch (sort) {
      case "recommended": {
        if (selectedCategory !== "ALL") {
          return hydrated && hasSignals
            ? rank(sorted, { boostCategory: selectedCategory })
            : sorted;
        }
        if (hydrated && hasSignals) {
          // Keep up to 4 top directly-interacted pieces right at the top, then round-robin all categories
          const topIds = getTopProductIds(4);
          const byId = new Map(sorted.map((p) => [p.id, p]));
          const pinned: ProductCardData[] = [];
          const pinnedSet = new Set<string>();
          for (const id of topIds) {
            const match = byId.get(id);
            if (match && !pinnedSet.has(match.id)) {
              pinned.push(match);
              pinnedSet.add(match.id);
            }
          }
          const rest = sorted.filter((p) => !pinnedSet.has(p.id));
          const mixedRest = interleaveProductsByCategory(rank(rest), categoryOrder);
          return [...pinned, ...mixedRest];
        }
        return interleaveProductsByCategory(sorted, categoryOrder);
      }
      case "price-asc":
        sorted.sort((a, b) => Number(a.basePrice) - Number(b.basePrice));
        break;
      case "price-desc":
        sorted.sort((a, b) => Number(b.basePrice) - Number(a.basePrice));
        break;
      case "title-asc":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "bestseller":
        sorted.sort((a, b) => Number(Boolean(b.isBestseller)) - Number(Boolean(a.isBestseller)));
        break;
      default:
        break;
    }
    return sorted;
  }, [
    products,
    categories,
    selectedCategory,
    collection,
    query,
    sort,
    minPrice,
    maxPrice,
    inStockOnly,
    hydrated,
    hasSignals,
    rank,
    getTopProductIds,
  ]);

  // Reset to page 1 whenever filters, search, or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, collection, query, sort, minPrice, maxPrice, inStockOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / DESKTOP_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * DESKTOP_PAGE_SIZE;
  const endIdx = startIdx + DESKTOP_PAGE_SIZE;

  function handlePageChange(nextPage: number) {
    setCurrentPage(nextPage);
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const activeFilterCount =
    (selectedCategory !== "ALL" ? 1 : 0) +
    (collection !== "ALL" ? 1 : 0) +
    (query.trim() ? 1 : 0) +
    (minPrice.trim() ? 1 : 0) +
    (maxPrice.trim() ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  function resetAll() {
    setSelectedCategory("ALL");
    setCollection("ALL");
    setQuery("");
    setSort("recommended");
    setMinPrice("");
    setMaxPrice("");
    setInStockOnly(false);
    setCurrentPage(1);
  }

  const sidebarContent = (
    <div className="space-y-7 text-xs">
      {/* Categories with exact live product counts */}
      <div>
        <h3 className="mb-3 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
          Categories
        </h3>
        <ul className="space-y-1">
          <li>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("ALL");
                setMobileFilterOpen(false);
              }}
              className={`flex w-full items-center justify-between border-l-2 px-3 py-2 text-left transition ${
                selectedCategory === "ALL"
                  ? "border-[#a83823] bg-[#f1ede6] font-medium text-[#161311]"
                  : "border-transparent text-[#4f4740] hover:bg-[#faf7f2] hover:text-[#161311]"
              }`}
            >
              <span>All Products</span>
              <span className="tabular-nums text-[11px] text-[#786f66]">({products.length})</span>
            </button>
          </li>
          {categories.map((cat) => {
            const count = counts.byCat.get(cat.slug) ?? cat.count;
            const active = selectedCategory === cat.slug;
            return (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    setMobileFilterOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 border-l-2 px-3 py-2 text-left transition ${
                    active
                      ? "border-[#a83823] bg-[#f1ede6] font-medium text-[#161311]"
                      : "border-transparent text-[#4f4740] hover:bg-[#faf7f2] hover:text-[#161311]"
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="shrink-0 tabular-nums text-[11px] text-[#786f66]">({count})</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Optional User-Controlled Section Filter */}
      <div className="border-t border-[#e5ded3] pt-6">
        <h3 className="mb-3 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
          Curated View
        </h3>
        <ul className="space-y-1">
          {(
            [
              { id: "ALL", label: "Everything", count: products.length },
              { id: "NEW", label: "New Arrivals", count: counts.newCount },
              { id: "BESTSELLER", label: "Bestsellers", count: counts.bestCount },
              { id: "FEATURED", label: "Featured Edit", count: counts.featuredCount },
            ] as const
          ).map((opt) => (
            <li key={opt.id}>
              <button
                type="button"
                onClick={() => {
                  setCollection(opt.id);
                  setMobileFilterOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left transition ${
                  collection === opt.id
                    ? "bg-[#161311] text-[#fbf9f6]"
                    : "text-[#4f4740] hover:bg-[#faf7f2] hover:text-[#161311]"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    collection === opt.id ? "text-[#d6cec2]" : "text-[#786f66]"
                  }`}
                >
                  ({opt.count})
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Price Range */}
      <div className="border-t border-[#e5ded3] pt-6">
        <h3 className="mb-3 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
          Price Range (USD)
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min $"
            aria-label="Minimum price"
            className="w-full border border-[#d6cec2] bg-white px-2.5 py-2 text-xs focus:border-[#161311] focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max $"
            aria-label="Maximum price"
            className="w-full border border-[#d6cec2] bg-white px-2.5 py-2 text-xs focus:border-[#161311] focus:outline-none"
          />
        </div>
      </div>

      {/* Availability */}
      <div className="border-t border-[#e5ded3] pt-6">
        <h3 className="mb-3 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
          Availability
        </h3>
        <label className="flex cursor-pointer items-center justify-between text-[#3f3833]">
          <span className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#161311]"
            />
            In stock only
          </span>
          <span className="tabular-nums text-[11px] text-[#786f66]">({counts.inStockCount})</span>
        </label>
      </div>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetAll}
          className="w-full border border-[#161311] bg-white py-2.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#161311] transition hover:bg-[#161311] hover:text-[#fbf9f6]"
        >
          Clear All Filters ({activeFilterCount})
        </button>
      )}
    </div>
  );

  const selectedCategoryName =
    selectedCategory === "ALL"
      ? "All Products"
      : categories.find((c) => c.slug === selectedCategory)?.name ?? "Collection";

  return (
    <section
      ref={sectionRef}
      id="collection"
      className="mx-auto max-w-[1400px] scroll-mt-20 px-4 py-12 sm:px-6 sm:py-16 lg:px-10"
    >
      {/* Section Heading */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e5ded3] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#8e6e3f]">
            Complete Collection
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-normal text-[#161311] sm:text-4xl">
            {selectedCategoryName}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-light text-[#635a52]">
            <span className="lg:hidden">
              Showing {filteredProducts.length} of {products.length}{" "}
              {products.length === 1 ? "piece" : "pieces"} — filter by category, collection, or price.
            </span>
            <span className="hidden lg:inline">
              {filteredProducts.length === 0
                ? `Showing 0 of ${products.length} pieces`
                : `Showing ${startIdx + 1}–${Math.min(endIdx, filteredProducts.length)} of ${filteredProducts.length} ${filteredProducts.length === 1 ? "piece" : "pieces"}`}
              {hydrated && hasSignals && sort === "recommended"
                ? " · tailored to your browsing."
                : " — filter by category, collection, or price."}
            </span>
            {hydrated && hasSignals && sort === "recommended" && (
              <button
                type="button"
                onClick={clear}
                className="inline-flex items-center gap-1 text-[10px] font-normal uppercase tracking-[0.14em] text-[#8e6e3f] underline underline-offset-2 hover:text-[#161311]"
              >
                <RotateCcw className="h-2.5 w-2.5" strokeWidth={1.5} />
                Reset picks
              </button>
            )}
          </div>
        </div>

        {/* Live Search & Sort */}
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center border border-[#d6cec2] bg-white px-3 py-2 sm:w-64">
            <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#786f66]" strokeWidth={1.5} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Live search products..."
              aria-label="Live search all products"
              className="w-full bg-transparent text-xs text-[#161311] placeholder:text-[#786f66] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="ml-1 text-[#786f66] hover:text-[#161311]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-2 border border-[#161311] bg-white px-4 py-2 text-[11px] font-normal uppercase tracking-[0.14em] text-[#161311] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.4} />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              aria-label="Sort products"
              className="border border-[#d6cec2] bg-white px-3 py-2 text-xs font-normal text-[#161311] focus:border-[#161311] focus:outline-none"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="newest">Sort: Newest</option>
              <option value="bestseller">Sort: Bestsellers</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="title-asc">Name: A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Quick Category Pills on Mobile (with counts) */}
      <div className="mt-4 flex gap-2 overflow-x-auto pb-2 lg:hidden">
        <button
          type="button"
          onClick={() => setSelectedCategory("ALL")}
          className={`shrink-0 border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.12em] ${
            selectedCategory === "ALL"
              ? "border-[#161311] bg-[#161311] text-[#fbf9f6]"
              : "border-[#d6cec2] bg-white text-[#4f4740]"
          }`}
        >
          All ({products.length})
        </button>
        {categories.map((cat) => {
          const count = counts.byCat.get(cat.slug) ?? cat.count;
          const active = selectedCategory === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`shrink-0 border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.12em] ${
                active
                  ? "border-[#161311] bg-[#161311] text-[#fbf9f6]"
                  : "border-[#d6cec2] bg-white text-[#4f4740]"
              }`}
            >
              {cat.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Main Side-Filter + Full Product Grid Layout */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)]">
        {/* Desktop Sticky Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 border border-[#e5ded3] bg-[#fbf9f6] p-5">
            {sidebarContent}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="min-w-0">
          {filteredProducts.length === 0 ? (
            <div className="border border-[#e5ded3] bg-[#fbf9f6] px-6 py-20 text-center">
              <p className="font-serif text-3xl font-normal text-[#161311]">
                No pieces matched your filters
              </p>
              <p className="mt-2 text-xs font-light text-[#635a52]">
                Try removing a filter, widening your price range, or searching a different keyword.
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-6 bg-[#161311] px-7 py-3 text-[11px] font-normal uppercase tracking-[0.2em] text-[#fbf9f6] hover:bg-[#a83823]"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-3.5 gap-y-8 sm:gap-x-5 sm:gap-y-10 md:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((product, idx) => {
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
                totalItems={filteredProducts.length}
                pageSize={DESKTOP_PAGE_SIZE}
                onPageChange={handlePageChange}
              />
            </>
          )}
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close filters"
            className="flex-1 bg-[#161311]/55"
            onClick={() => setMobileFilterOpen(false)}
          />
          <aside className="flex h-full w-80 max-w-[85vw] flex-col border-l border-[#e5ded3] bg-[#fbf9f6]">
            <div className="flex items-center justify-between border-b border-[#e5ded3] px-5 py-4">
              <span className="text-xs font-medium uppercase tracking-[0.18em]">Filters</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Dismiss filters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{sidebarContent}</div>
          </aside>
        </div>
      )}
    </section>
  );
}
