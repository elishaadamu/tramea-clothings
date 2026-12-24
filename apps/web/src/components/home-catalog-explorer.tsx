"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { ProductCard, type ProductCardData } from "./product-card";
import { DESKTOP_PAGE_SIZE, DesktopPagination } from "./desktop-pagination";
import { useAffinity } from "./affinity-provider";
import { useCurrency } from "./currency-provider";
import { interleaveProductsByCategory } from "@/lib/catalog-mix";
import {
  COLOR_FAMILY_DEFS,
  matchesPriceRange,
  PRICE_BRACKETS_USD,
  sortSizeTokens,
} from "@/lib/filter-utils";

export interface HomeCategoryOption {
  id: string;
  name: string;
  slug: string;
  count: number;
}

type CollectionFilter = "ALL" | "NEW" | "BESTSELLER" | "FEATURED" | "SALE";
type SortOption = "recommended" | "newest" | "bestseller" | "price-asc" | "price-desc" | "title-asc";

export function HomeCatalogExplorer({
  products,
  categories,
}: {
  products: ProductCardData[];
  categories: HomeCategoryOption[];
}) {
  const { hydrated, hasSignals, rank, getTopProductIds, clear } = useAffinity();
  const { currency, rates, format } = useCurrency();
  const sectionRef = useRef<HTMLElement | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [collection, setCollection] = useState<CollectionFilter>("ALL");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("recommended");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [activeBracket, setActiveBracket] = useState<string | null>(null);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // Convert active-currency user inputs back to USD so filtering stays accurate in any currency
  const fxRate = useMemo(() => {
    if (currency === "USD") return 1;
    const raw = rates?.[currency];
    const num = raw ? Number(raw) : NaN;
    return Number.isFinite(num) && num > 0 ? num : 1;
  }, [currency, rates]);

  const catalogMaxUsd = useMemo(() => {
    let maxVal = 0;
    for (const p of products) {
      const n = Number(p.basePrice);
      if (Number.isFinite(n) && n > maxVal) maxVal = n;
    }
    return Math.max(50, Math.ceil(maxVal / 10) * 10);
  }, [products]);

  const formatBracketLabel = (minUsd: number | null, maxUsd: number | null) => {
    if (minUsd === null && maxUsd !== null) {
      const maxStr = format(maxUsd, "USD") ?? `$${maxUsd}`;
      return `Under ${maxStr}`;
    }
    if (minUsd !== null && maxUsd === null) {
      const minStr = format(minUsd, "USD") ?? `$${minUsd}`;
      return `${minStr}+`;
    }
    if (minUsd !== null && maxUsd !== null) {
      const minStr = format(minUsd, "USD") ?? `$${minUsd}`;
      const maxStr = format(maxUsd, "USD") ?? `$${maxUsd}`;
      return `${minStr} – ${maxStr}`;
    }
    return "All Prices";
  };

  const facets = useMemo(() => {
    const byCat = new Map<string, number>();
    const byColor = new Map<string, number>();
    const bySize = new Map<string, number>();
    const byBracket = new Map<string, number>();
    let newCount = 0;
    let bestCount = 0;
    let featuredCount = 0;
    let saleCount = 0;
    let inStockCount = 0;

    for (const p of products) {
      byCat.set(p.categorySlug, (byCat.get(p.categorySlug) ?? 0) + 1);
      if (p.isNewArrival) newCount++;
      if (p.isBestseller) bestCount++;
      if (p.isFeatured) featuredCount++;
      if (p.compareAtPrice) saleCount++;
      if (p.inStock) inStockCount++;

      const priceNum = Number(p.basePrice);
      for (const br of PRICE_BRACKETS_USD) {
        if (matchesPriceRange(priceNum, br.minUsd, br.maxUsd)) {
          byBracket.set(br.id, (byBracket.get(br.id) ?? 0) + 1);
        }
      }

      if (p.colorFamilies) {
        for (const fam of p.colorFamilies) {
          byColor.set(fam, (byColor.get(fam) ?? 0) + 1);
        }
      }
      if (p.sizes) {
        for (const sz of p.sizes) {
          bySize.set(sz, (bySize.get(sz) ?? 0) + 1);
        }
      }
    }

    const availableColors = COLOR_FAMILY_DEFS.filter((def) => (byColor.get(def.id) ?? 0) > 0).map(
      (def) => ({ ...def, count: byColor.get(def.id) ?? 0 })
    );
    const availableSizes = sortSizeTokens(Array.from(bySize.keys())).map((sz) => ({
      size: sz,
      count: bySize.get(sz) ?? 0,
    }));

    return {
      byCat,
      byBracket,
      availableColors,
      availableSizes,
      newCount,
      bestCount,
      featuredCount,
      saleCount,
      inStockCount,
    };
  }, [products]);

  const parsedPriceFilterUsd = useMemo(() => {
    if (activeBracket) {
      const br = PRICE_BRACKETS_USD.find((b) => b.id === activeBracket);
      return { minUsd: br?.minUsd ?? null, maxUsd: br?.maxUsd ?? null };
    }
    const rawMin = minPrice.trim() ? Number(minPrice) : null;
    const rawMax = maxPrice.trim() ? Number(maxPrice) : null;
    return {
      minUsd: rawMin !== null && Number.isFinite(rawMin) ? rawMin / fxRate : null,
      maxUsd: rawMax !== null && Number.isFinite(rawMax) ? rawMax / fxRate : null,
    };
  }, [activeBracket, minPrice, maxPrice, fxRate]);

  const sliderMaxDisplay = Math.ceil(catalogMaxUsd * fxRate);
  const sliderCurrentDisplay = maxPrice.trim()
    ? Math.min(sliderMaxDisplay, Math.max(0, Number(maxPrice) || 0))
    : activeBracket
    ? (() => {
        const br = PRICE_BRACKETS_USD.find((b) => b.id === activeBracket);
        return br?.maxUsd ? Math.round(br.maxUsd * fxRate) : sliderMaxDisplay;
      })()
    : sliderMaxDisplay;

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = products.filter((p) => {
      if (selectedCategory !== "ALL" && p.categorySlug !== selectedCategory) return false;
      if (collection === "NEW" && !p.isNewArrival) return false;
      if (collection === "BESTSELLER" && !p.isBestseller) return false;
      if (collection === "FEATURED" && !p.isFeatured) return false;
      if (collection === "SALE" && !p.compareAtPrice) return false;
      if (inStockOnly && !p.inStock) return false;

      if (
        !matchesPriceRange(
          Number(p.basePrice),
          parsedPriceFilterUsd.minUsd,
          parsedPriceFilterUsd.maxUsd
        )
      ) {
        return false;
      }

      if (selectedColors.length > 0) {
        const productColors = p.colorFamilies ?? [];
        if (!selectedColors.some((c) => productColors.includes(c))) return false;
      }

      if (selectedSizes.length > 0) {
        const productSizes = p.sizes ?? [];
        if (!selectedSizes.some((s) => productSizes.includes(s))) return false;
      }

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
          return [...pinned, ...interleaveProductsByCategory(rank(rest), categoryOrder)];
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
    parsedPriceFilterUsd,
    selectedColors,
    selectedSizes,
    inStockOnly,
    hydrated,
    hasSignals,
    rank,
    getTopProductIds,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    selectedCategory,
    collection,
    query,
    sort,
    activeBracket,
    minPrice,
    maxPrice,
    selectedColors,
    selectedSizes,
    inStockOnly,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / DESKTOP_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * DESKTOP_PAGE_SIZE;
  const endIdx = startIdx + DESKTOP_PAGE_SIZE;

  function handlePageChange(nextPage: number) {
    setCurrentPage(nextPage);
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggleColor(id: string) {
    setSelectedColors((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSize(size: string) {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((x) => x !== size) : [...prev, size]
    );
  }

  function selectBracket(id: string) {
    setMinPrice("");
    setMaxPrice("");
    setActiveBracket((prev) => (prev === id ? null : id));
  }

  function resetAll() {
    setSelectedCategory("ALL");
    setCollection("ALL");
    setQuery("");
    setSort("recommended");
    setActiveBracket(null);
    setMinPrice("");
    setMaxPrice("");
    setSelectedColors([]);
    setSelectedSizes([]);
    setInStockOnly(false);
    setCurrentPage(1);
  }

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (selectedCategory !== "ALL") {
    const label = categories.find((c) => c.slug === selectedCategory)?.name ?? selectedCategory;
    activeChips.push({
      key: "cat",
      label,
      onRemove: () => setSelectedCategory("ALL"),
    });
  }
  if (collection !== "ALL") {
    const colLabel: Record<CollectionFilter, string> = {
      ALL: "",
      NEW: "New Arrivals",
      BESTSELLER: "Bestsellers",
      FEATURED: "Featured Edit",
      SALE: "Special Offers",
    };
    activeChips.push({
      key: "col",
      label: colLabel[collection],
      onRemove: () => setCollection("ALL"),
    });
  }
  if (activeBracket) {
    const br = PRICE_BRACKETS_USD.find((b) => b.id === activeBracket);
    if (br) {
      activeChips.push({
        key: "price-br",
        label: formatBracketLabel(br.minUsd, br.maxUsd),
        onRemove: () => setActiveBracket(null),
      });
    }
  } else if (minPrice.trim() || maxPrice.trim()) {
    const parts: string[] = [];
    if (minPrice.trim()) parts.push(`Min ${currency} ${minPrice.trim()}`);
    if (maxPrice.trim()) parts.push(`Max ${currency} ${maxPrice.trim()}`);
    activeChips.push({
      key: "price-custom",
      label: parts.join(" · "),
      onRemove: () => {
        setMinPrice("");
        setMaxPrice("");
      },
    });
  }
  for (const colId of selectedColors) {
    const label = COLOR_FAMILY_DEFS.find((d) => d.id === colId)?.label ?? colId;
    activeChips.push({
      key: `color-${colId}`,
      label: `Colour: ${label}`,
      onRemove: () => toggleColor(colId),
    });
  }
  for (const sz of selectedSizes) {
    activeChips.push({
      key: `size-${sz}`,
      label: `Size: ${sz}`,
      onRemove: () => toggleSize(sz),
    });
  }
  if (inStockOnly) {
    activeChips.push({
      key: "stock",
      label: "In stock only",
      onRemove: () => setInStockOnly(false),
    });
  }
  if (query.trim()) {
    activeChips.push({
      key: "q",
      label: `"${query.trim()}"`,
      onRemove: () => setQuery(""),
    });
  }

  const activeFilterCount = activeChips.length;

  const sidebarContent = (
    <div className="space-y-6 text-xs">
      {/* Categories */}
      <div>
        <h3 className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
          Categories
        </h3>
        <ul className="space-y-0.5">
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
            const count = facets.byCat.get(cat.slug) ?? cat.count;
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

      {/* Price Range (currency-aware brackets + slider + min/max inputs) */}
      <div className="border-t border-[#e5ded3] pt-5">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
            Price ({currency})
          </h3>
          {(activeBracket || minPrice || maxPrice) && (
            <button
              type="button"
              onClick={() => {
                setActiveBracket(null);
                setMinPrice("");
                setMaxPrice("");
              }}
              className="text-[10px] uppercase tracking-[0.12em] text-[#a83823] hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        <div className="space-y-1">
          {PRICE_BRACKETS_USD.map((br) => {
            const count = facets.byBracket.get(br.id) ?? 0;
            if (count === 0) return null;
            const active = activeBracket === br.id;
            return (
              <button
                key={br.id}
                type="button"
                onClick={() => selectBracket(br.id)}
                className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left transition ${
                  active
                    ? "bg-[#161311] text-[#fbf9f6]"
                    : "text-[#4f4740] hover:bg-[#faf7f2] hover:text-[#161311]"
                }`}
              >
                <span className="tabular-nums">{formatBracketLabel(br.minUsd, br.maxUsd)}</span>
                <span className={`tabular-nums text-[10px] ${active ? "text-[#d6cec2]" : "text-[#786f66]"}`}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 space-y-2">
          <input
            type="range"
            min={0}
            max={sliderMaxDisplay}
            step={Math.max(1, Math.round(sliderMaxDisplay / 40))}
            value={sliderCurrentDisplay}
            onChange={(e) => {
              setActiveBracket(null);
              setMaxPrice(e.target.value);
            }}
            aria-label="Maximum price slider"
            className="w-full accent-[#a83823]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => {
                setActiveBracket(null);
                setMinPrice(e.target.value);
              }}
              placeholder={`Min (${currency})`}
              aria-label="Minimum price"
              className="w-full border border-[#d6cec2] bg-white px-2.5 py-1.5 text-xs focus:border-[#161311] focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => {
                setActiveBracket(null);
                setMaxPrice(e.target.value);
              }}
              placeholder={`Max (${currency})`}
              aria-label="Maximum price"
              className="w-full border border-[#d6cec2] bg-white px-2.5 py-1.5 text-xs focus:border-[#161311] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Curated View & Sale */}
      <div className="border-t border-[#e5ded3] pt-5">
        <h3 className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
          Curated View
        </h3>
        <ul className="space-y-1">
          {(
            [
              { id: "ALL", label: "Everything", count: products.length },
              { id: "NEW", label: "New Arrivals", count: facets.newCount },
              { id: "BESTSELLER", label: "Bestsellers", count: facets.bestCount },
              { id: "FEATURED", label: "Featured Edit", count: facets.featuredCount },
              { id: "SALE", label: "Special Offers", count: facets.saleCount },
            ] as const
          ).map((opt) => (
            <li key={opt.id}>
              <button
                type="button"
                onClick={() => {
                  setCollection(opt.id);
                  setMobileFilterOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-1.5 text-left transition ${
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

      {/* Colour Family Swatches */}
      {facets.availableColors.length > 0 && (
        <div className="border-t border-[#e5ded3] pt-5">
          <h3 className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
            Colour
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {facets.availableColors.map((col) => {
              const active = selectedColors.includes(col.id);
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => toggleColor(col.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                    active
                      ? "border-[#161311] bg-[#161311] text-[#fbf9f6]"
                      : "border-[#d6cec2] bg-white text-[#3f3833] hover:border-[#161311]"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#b5aa9a]"
                    style={{ backgroundColor: col.hex }}
                  />
                  <span>{col.label}</span>
                  <span className={`tabular-nums text-[9px] ${active ? "text-[#d6cec2]" : "text-[#786f66]"}`}>
                    {col.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Size & Length Chips */}
      {facets.availableSizes.length > 0 && (
        <div className="border-t border-[#e5ded3] pt-5">
          <h3 className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
            Size &amp; Length
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {facets.availableSizes.slice(0, 18).map((item) => {
              const active = selectedSizes.includes(item.size);
              return (
                <button
                  key={item.size}
                  type="button"
                  onClick={() => toggleSize(item.size)}
                  className={`min-w-[38px] rounded border px-2 py-1 text-[11px] transition ${
                    active
                      ? "border-[#161311] bg-[#161311] text-[#fbf9f6]"
                      : "border-[#d6cec2] bg-white text-[#3f3833] hover:border-[#161311]"
                  }`}
                >
                  {item.size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Availability */}
      <div className="border-t border-[#e5ded3] pt-5">
        <h3 className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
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
          <span className="tabular-nums text-[11px] text-[#786f66]">({facets.inStockCount})</span>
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
              {products.length === 1 ? "piece" : "pieces"} — filter by category, price, colour, or size.
            </span>
            <span className="hidden lg:inline">
              {filteredProducts.length === 0
                ? `Showing 0 of ${products.length} pieces`
                : `Showing ${startIdx + 1}–${Math.min(endIdx, filteredProducts.length)} of ${filteredProducts.length} ${filteredProducts.length === 1 ? "piece" : "pieces"}`}
              {hydrated && hasSignals && sort === "recommended"
                ? " · tailored to your browsing."
                : " — filter by category, price, colour, or size."}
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

      {/* Quick Category Pills on Mobile */}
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
          const count = facets.byCat.get(cat.slug) ?? cat.count;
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
      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[270px_minmax(0,1fr)]">
        {/* Desktop Sticky Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto border border-[#e5ded3] bg-[#fbf9f6] p-5">
            {sidebarContent}
          </div>
        </aside>

        {/* Active Chips + Product Grid */}
        <div className="min-w-0">
          {activeChips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#d6cec2] bg-white px-3 py-1 text-[11px] text-[#161311] transition hover:border-[#a83823] hover:text-[#a83823]"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3" strokeWidth={1.6} />
                </button>
              ))}
              <button
                type="button"
                onClick={resetAll}
                className="ml-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[#a83823] underline underline-offset-2 hover:text-[#161311]"
              >
                Clear all
              </button>
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="border border-[#e5ded3] bg-[#fbf9f6] px-6 py-20 text-center">
              <p className="font-serif text-3xl font-normal text-[#161311]">
                No pieces matched your filters
              </p>
              <p className="mt-2 text-xs font-light text-[#635a52]">
                Try removing a filter, widening your price range, or choosing another colour or size.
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
