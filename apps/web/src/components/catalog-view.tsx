import React from "react";
import Link from "next/link";
import { getStorefrontCategories, queryStorefrontProducts } from "@/lib/store-data";
import { ProductCard } from "@/components/product-card";
import { CatalogSearchBar } from "@/components/catalog-search-bar";

export async function CatalogView({
  title,
  description,
  categorySlug,
  searchParams,
  bannerImage,
}: {
  title: string;
  description: string;
  categorySlug?: string;
  bannerImage?: string;
  searchParams: { q?: string; sort?: string; min?: string; max?: string; stock?: string; page?: string };
}) {
  const page = Number(searchParams.page ?? "1") || 1;
  const minPrice = searchParams.min ? Number(searchParams.min) : undefined;
  const maxPrice = searchParams.max ? Number(searchParams.max) : undefined;

  const [categories, result] = await Promise.all([
    getStorefrontCategories(),
    queryStorefrontProducts({
      categorySlug,
      query: searchParams.q,
      sort: searchParams.sort,
      minPrice,
      maxPrice,
      inStockOnly: searchParams.stock === "1",
      page,
      pageSize: 12,
    }),
  ]);

  const basePath = categorySlug ? `/category/${categorySlug}` : searchParams.q ? `/search` : `/shop`;

  function buildUrl(overrides: Record<string, string | undefined>) {
    const merged = new URLSearchParams();
    const cur: Record<string, string | undefined> = {
      q: searchParams.q,
      sort: searchParams.sort,
      min: searchParams.min,
      max: searchParams.max,
      stock: searchParams.stock,
      ...overrides,
    };
    for (const [k, v] of Object.entries(cur)) {
      if (v) merged.set(k, v);
    }
    const qs = merged.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  return (
    <div>
      {/* Editorial Header Band */}
      <section className="border-b border-[#d6cec2] bg-[#ede8df]">
        <div className="mx-auto grid max-w-[1400px] items-center gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:px-10">
          <div className={bannerImage ? "min-w-0 lg:col-span-8" : "min-w-0 lg:col-span-12"}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
              TRAMÉA Collection
            </p>
            <h1 className="mt-2 font-serif text-3xl font-normal sm:text-5xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm font-light leading-relaxed text-[#635a52]">{description}</p>
            <p className="mt-4 text-xs font-light uppercase tracking-[0.14em] text-[#786f66]">
              {result.total} {result.total === 1 ? "piece" : "pieces"} available
            </p>
          </div>
          {bannerImage && (
            <div className="hidden lg:col-span-4 lg:block">
              <div className="aspect-[16/9] overflow-hidden border border-[#e5ded3] bg-[#fbf9f6]">
                <img src={bannerImage} alt={title} className="h-full w-full object-cover" />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Filter & Sort Controls */}
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10 lg:px-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <CatalogSearchBar
            basePath={basePath}
            initialQuery={searchParams.q ?? ""}
            currentParams={{
              sort: searchParams.sort,
              min: searchParams.min,
              max: searchParams.max,
              stock: searchParams.stock,
            }}
            placeholder={
              categorySlug
                ? `Search in ${title}...`
                : "Search dresses, lingerie, hair, jewelry..."
            }
          />
          {searchParams.q?.trim() && (
            <p className="text-xs text-[#635a52]">
              Live results for <strong className="text-[#161311]">&ldquo;{searchParams.q.trim()}&rdquo;</strong>
            </p>
          )}
        </div>

        <div className="flex flex-col justify-between gap-4 border-b border-[#d6cec2] pb-6 sm:gap-5 lg:flex-row lg:items-center">
          <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
            <Link
              href="/shop"
              className={`shrink-0 whitespace-nowrap border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition sm:px-4 ${
                !categorySlug
                  ? "border-[#161311] bg-[#161311] text-[#f7f4ef]"
                  : "border-[#d6cec2] bg-transparent text-[#161311] hover:border-[#161311]"
              }`}
            >
              All
            </Link>
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/category/${c.slug}`}
                className={`shrink-0 whitespace-nowrap border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition sm:px-4 ${
                  categorySlug === c.slug
                    ? "border-[#161311] bg-[#161311] text-[#f7f4ef]"
                    : "border-[#d6cec2] bg-transparent text-[#161311] hover:border-[#161311]"
                }`}
              >
                {c.name}
              </Link>
            ))}
          </div>

          <form
            method="GET"
            action={basePath}
            className="grid w-full grid-cols-2 items-center gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3"
          >
            {searchParams.q && <input type="hidden" name="q" value={searchParams.q} />}
            <select
              name="sort"
              defaultValue={searchParams.sort ?? "newest"}
              aria-label="Sort products"
              className="col-span-2 border border-[#b5aa9a] bg-white px-3 py-2 text-xs text-[#161311] sm:col-span-1"
            >
              <option value="newest">Newest</option>
              <option value="bestseller">Bestsellers</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="title-asc">Alphabetical</option>
            </select>
            <input
              type="number"
              name="min"
              defaultValue={searchParams.min ?? ""}
              placeholder="Min $"
              className="w-full border border-[#b5aa9a] bg-white px-2.5 py-2 text-xs sm:w-20"
            />
            <input
              type="number"
              name="max"
              defaultValue={searchParams.max ?? ""}
              placeholder="Max $"
              className="w-full border border-[#b5aa9a] bg-white px-2.5 py-2 text-xs sm:w-20"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-[#635a52]">
              <input type="checkbox" name="stock" value="1" defaultChecked={searchParams.stock === "1"} />
              In stock
            </label>
            <button
              type="submit"
              className="bg-[#161311] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef] hover:bg-[#a83823]"
            >
              Apply
            </button>
          </form>
        </div>

        {/* Grid */}
        {result.items.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-serif text-3xl font-medium">No pieces matched your filters</p>
            <p className="mt-2 text-sm text-[#635a52]">Try clearing your search or widening the price range.</p>
            <Link
              href="/shop"
              className="mt-6 inline-block bg-[#161311] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f7f4ef]"
            >
              Reset Filters
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:mt-10 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
            {result.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {result.totalPages > 1 && (
          <div className="mt-12 flex flex-wrap items-center justify-center gap-2 sm:mt-14">
            {Array.from({ length: result.totalPages }, (_, i) => i + 1).map((pNum) => (
              <Link
                key={pNum}
                href={buildUrl({ page: String(pNum) })}
                className={`inline-flex h-10 w-10 items-center justify-center border font-mono text-xs ${
                  pNum === result.page
                    ? "border-[#161311] bg-[#161311] text-[#f7f4ef]"
                    : "border-[#d6cec2] text-[#161311] hover:border-[#161311]"
                }`}
              >
                {pNum}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
