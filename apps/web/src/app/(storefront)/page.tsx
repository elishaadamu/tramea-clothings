import React from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { EditorialFacetBackdrop, FacetDivider } from "@tramea/ui";
import {
  getApprovedStorefrontReviews,
  getStorefrontCategories,
  queryStorefrontProducts,
} from "@/lib/store-data";
import { ProductCard } from "@/components/product-card";
import { NewsletterForm } from "@/components/newsletter-form";

export const dynamic = "force-dynamic";

function GeometricPlaceholder({ label }: { label: string }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#161311] text-[#f7f4ef]">
      <EditorialFacetBackdrop className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="relative z-10 px-6 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8e6e3f]">TRAMÉA</p>
        <p className="mt-2 font-serif text-xl font-medium tracking-wide">{label}</p>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const [categories, newArrivals, bestsellers, hairCollection, featured, recentLookbook, reviews] =
    await Promise.all([
      getStorefrontCategories(),
      queryStorefrontProducts({ isNewArrival: true, pageSize: 4 }),
      queryStorefrontProducts({ isBestseller: true, pageSize: 4 }),
      queryStorefrontProducts({ categorySlug: "hair-extensions", pageSize: 4 }),
      queryStorefrontProducts({ isFeatured: true, pageSize: 3 }),
      queryStorefrontProducts({ sort: "newest", pageSize: 6 }),
      getApprovedStorefrontReviews(3),
    ]);

  const heroProduct =
    featured.items[0] ?? newArrivals.items[0] ?? recentLookbook.items[0] ?? null;
  const heroPool = [
    ...featured.items,
    ...newArrivals.items,
    ...recentLookbook.items,
  ];
  const heroShowcase: typeof recentLookbook.items = [];
  const seenHeroIds = new Set<string>();
  for (const item of heroPool) {
    if (seenHeroIds.has(item.id)) continue;
    seenHeroIds.add(item.id);
    heroShowcase.push(item);
    if (heroShowcase.length >= 3) break;
  }
  const heroPrimary = heroShowcase[0] ?? null;
  const heroSecondary = heroShowcase.slice(1, 3);
  const featuredHeroProduct =
    featured.items[0] ?? newArrivals.items[0] ?? bestsellers.items[0] ?? recentLookbook.items[0] ?? null;
  const hairSpotlightOne = hairCollection.items[0] ?? null;
  const hairSpotlightTwo = hairCollection.items[1] ?? null;
  const capsuleList =
    featured.items.length > 0 ? featured.items : recentLookbook.items.slice(0, 3);
  const lookbookProducts = recentLookbook.items.slice(0, 6);

  return (
    <div>
      {/* 3. PREMIUM EDITORIAL SPLIT HERO (zero stretched product cutouts, zero gradients) */}
      <section className="relative overflow-hidden border-b border-[#d6cec2] bg-[#ede8df]">
        <div className="mx-auto grid max-w-[1400px] items-stretch gap-8 px-6 py-12 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:py-16">
          {/* Left Editorial Masthead Panel */}
          <div className="relative flex flex-col justify-center border border-[#d6cec2] bg-[#f7f4ef] p-8 clip-corner-tr sm:p-11 lg:col-span-6 lg:p-14">
            <svg viewBox="0 0 60 60" className="absolute right-0 top-0 h-14 w-14" aria-hidden="true">
              <polygon points="0,0 60,0 60,60" fill="#a83823" />
              <polygon points="0,0 16,0 60,44 60,60" fill="#8e6e3f" opacity="0.6" />
            </svg>

            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83823]">
              Edition 04 · Architectural Poise
            </p>
            <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.06] tracking-[-0.01em] text-[#161311] sm:text-6xl">
              Composed in silk, tailored in <em className="italic text-[#a83823]">stone.</em>
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-[#3f3833] sm:text-base">
              Women&apos;s ready-to-wear, Chantilly silk intimates, unprocessed virgin human hair, and mitered brass accessories crafted for enduring movement.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2.5 bg-[#161311] px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] transition hover:bg-[#a83823]"
              >
                Shop Collection
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {heroProduct ? (
                <Link
                  href={`/product/${heroProduct.slug}`}
                  className="inline-flex items-center gap-2 border border-[#161311] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#161311] transition hover:bg-[#161311] hover:text-[#f7f4ef]"
                >
                  View Featured Piece
                </Link>
              ) : (
                <Link
                  href="/category/hair-extensions"
                  className="inline-flex items-center gap-2 border border-[#161311] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#161311] transition hover:bg-[#161311] hover:text-[#f7f4ef]"
                >
                  Virgin Hair Salon
                </Link>
              )}
            </div>
            <div className="mt-8 flex flex-wrap gap-6 border-t border-[#d6cec2] pt-5 text-[11px] uppercase tracking-[0.12em] text-[#635a52]">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-[#8e6e3f]" /> Tracked Worldwide
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#8e6e3f]" /> 14-Day Returns
              </span>
            </div>
          </div>

          {/* Right Architectural Gallery Stage — keeps product images crisply framed with object-contain */}
          <div className="relative overflow-hidden border border-[#161311] bg-[#161311] p-5 sm:p-7 lg:col-span-6">
            <EditorialFacetBackdrop className="pointer-events-none absolute inset-0 h-full w-full" />

            {!heroPrimary ? (
              <div className="relative z-10 flex h-full min-h-[380px] flex-col items-center justify-center border border-[#2e2925] bg-[#161311]/70 px-8 text-center text-[#f7f4ef]">
                <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#8e6e3f]">
                  TRAMÉA Atelier
                </p>
                <p className="mt-3 font-serif text-3xl font-medium">
                  New Season Curation
                </p>
                <p className="mt-2 max-w-xs text-xs text-[#b7afa6]">
                  Mark any published piece as Featured in Admin to spotlight it here.
                </p>
              </div>
            ) : heroSecondary.length === 0 ? (
              <Link
                href={`/product/${heroPrimary.slug}`}
                className="group relative z-10 flex h-full flex-col justify-between border border-[#2e2925] bg-[#211d1a] p-4 transition hover:border-[#8e6e3f]"
              >
                <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-white p-4 sm:aspect-square sm:max-h-[400px]">
                  <img
                    src={heroPrimary.primaryImage}
                    alt={heroPrimary.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="mt-4 flex items-end justify-between gap-4 text-[#f7f4ef]">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8e6e3f]">
                      Featured · {heroPrimary.categoryName}
                    </p>
                    <p className="mt-1 line-clamp-1 font-serif text-xl font-medium">
                      {heroPrimary.title}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-semibold tabular-nums">
                      ${heroPrimary.basePrice}
                    </p>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-[#d6cec2] group-hover:text-[#a83823]">
                      View <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="relative z-10 grid h-full gap-4 sm:grid-cols-12">
                {/* Primary Featured Card */}
                <Link
                  href={`/product/${heroPrimary.slug}`}
                  className="group flex flex-col justify-between border border-[#2e2925] bg-[#211d1a] p-3.5 transition hover:border-[#8e6e3f] sm:col-span-7"
                >
                  <div className="flex aspect-square w-full flex-1 items-center justify-center overflow-hidden bg-white p-3">
                    <img
                      src={heroPrimary.primaryImage}
                      alt={heroPrimary.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="mt-3 text-[#f7f4ef]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8e6e3f]">
                        Featured Edit
                      </p>
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        ${heroPrimary.basePrice}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 font-serif text-lg leading-snug font-medium group-hover:text-[#ded0bc]">
                      {heroPrimary.title}
                    </p>
                  </div>
                </Link>

                {/* Stacked Secondary Highlights */}
                <div className="grid grid-cols-2 gap-4 sm:col-span-5 sm:grid-cols-1">
                  {heroSecondary.map((item) => (
                    <Link
                      key={item.id}
                      href={`/product/${item.slug}`}
                      className="group flex flex-col justify-between border border-[#2e2925] bg-[#211d1a] p-2.5 transition hover:border-[#8e6e3f]"
                    >
                      <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-white p-2">
                        <img
                          src={item.primaryImage}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.04]"
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[#f7f4ef]">
                        <p className="line-clamp-1 text-xs font-medium group-hover:text-[#ded0bc]">
                          {item.title}
                        </p>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#8e6e3f]">
                          ${item.basePrice}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <FacetDivider topColor="#ede8df" bottomColor="#f7f4ef" accent />

      {/* 4. SHOP BY CATEGORY */}
      <section className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
              Four Pillars
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium sm:text-5xl">Shop by Category</h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 border-b border-[#161311] pb-1 text-xs font-semibold uppercase tracking-[0.14em] hover:border-[#a83823] hover:text-[#a83823]"
          >
            View All Pieces <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="group relative flex flex-col overflow-hidden border border-[#d6cec2] bg-[#ede8df] clip-corner-tr"
            >
              <div className="relative aspect-[3/4] overflow-hidden">
                {cat.displayImageUrl ? (
                  <img
                    src={cat.displayImageUrl}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                  />
                ) : (
                  <GeometricPlaceholder label={cat.name} />
                )}
                <div className="absolute inset-x-0 bottom-0 bg-[#161311]/90 p-5 text-[#f7f4ef]">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-medium tracking-wide">{cat.name}</h3>
                    <ArrowRight className="h-4 w-4 text-[#8e6e3f] transition group-hover:translate-x-1" />
                  </div>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#b7afa6]">
                    {cat._count.products} {cat._count.products === 1 ? "piece" : "pieces"}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. NEW ARRIVALS */}
      {newArrivals.items.length > 0 && (
        <section className="border-y border-[#d6cec2] bg-[#ede8df]">
          <div className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
                  Just Released
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium sm:text-5xl">New Arrivals</h2>
              </div>
              <Link
                href="/shop?sort=newest"
                className="inline-flex items-center gap-2 border-b border-[#161311] pb-1 text-xs font-semibold uppercase tracking-[0.14em] hover:border-[#a83823] hover:text-[#a83823]"
              >
                Shop New In <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {newArrivals.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. BESTSELLERS */}
      {bestsellers.items.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
                Client Signatures
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium sm:text-5xl">Bestsellers</h2>
            </div>
            <Link
              href="/shop?sort=bestseller"
              className="inline-flex items-center gap-2 border-b border-[#161311] pb-1 text-xs font-semibold uppercase tracking-[0.14em] hover:border-[#a83823] hover:text-[#a83823]"
            >
              View Icons <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {bestsellers.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 7. FEATURED COLLECTION SPLIT */}
      {featuredHeroProduct && (
        <section className="mx-auto max-w-[1400px] px-6 pb-20 lg:px-10">
          <div className="grid border border-[#d6cec2] bg-white lg:grid-cols-12">
            <div className="flex min-h-[380px] items-center justify-center bg-[#ede8df] p-6 lg:col-span-7 lg:p-10">
              <div className="flex aspect-square max-h-[460px] w-full items-center justify-center border border-[#d6cec2] bg-white p-4">
                <img
                  src={featuredHeroProduct.primaryImage}
                  alt={featuredHeroProduct.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
            <div className="flex flex-col justify-center p-8 sm:p-12 lg:col-span-5">
              <span className="inline-flex w-fit items-center gap-2 bg-[#ede8df] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6e542e] clip-facet-badge">
                <Sparkles className="h-3 w-3" /> Curated Edit
              </span>
              <h2 className="mt-5 font-serif text-3xl font-medium leading-tight sm:text-4xl">
                The Limestone &amp; Cinnabar Capsule
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#635a52]">
                Selected highlights from our active catalog, prepared inside signature matte obsidian mailers with tracked international dispatch.
              </p>
              <div className="mt-8 space-y-3 border-t border-[#d6cec2] pt-6">
                {capsuleList.map((p) => (
                  <Link
                    key={p.id}
                    href={`/product/${p.slug}`}
                    className="flex items-center justify-between gap-4 text-sm hover:text-[#a83823]"
                  >
                    <span className="truncate">{p.title}</span>
                    <span className="shrink-0 font-mono text-xs tabular-nums">${p.basePrice}</span>
                  </Link>
                ))}
              </div>
              <Link
                href="/shop"
                className="mt-8 inline-flex w-fit items-center gap-2 bg-[#161311] px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823]"
              >
                Explore Capsule <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 8. PROMOTIONAL CAMPAIGN BANNER */}
      <section className="relative overflow-hidden bg-[#161311] text-[#f7f4ef]">
        <EditorialFacetBackdrop className="pointer-events-none absolute inset-0 h-full w-full" />
        <div className="relative mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 px-6 py-20 lg:flex-row lg:items-center lg:px-10">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8e6e3f]">
              Private Privilege
            </p>
            <h2 className="mt-3 font-serif text-4xl font-medium sm:text-5xl">
              Ten percent off your first atelier dispatch.
            </h2>
            <p className="mt-4 text-sm text-[#d6cec2]">
              Apply code <span className="border border-[#8e6e3f] bg-[#211d1a] px-2 py-0.5 font-mono text-xs font-semibold text-[#f7f4ef]">ATELIER10</span> on orders of $100 or more at checkout, or <span className="font-mono text-xs">HAIR15</span> on virgin hair extensions above $180.
            </p>
          </div>
          <Link
            href="/shop"
            className="clip-chamfer-sm bg-[#a83823] px-9 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] transition hover:bg-[#8c2d1b]"
          >
            Redeem at Checkout
          </Link>
        </div>
      </section>

      {/* 9. HAIR EXTENSION COLLECTION SPOTLIGHT */}
      {hairCollection.items.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between lg:col-span-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
                  100% Virgin Human Hair
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium sm:text-5xl">
                  Cuticle-Aligned Salon Craft.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#635a52]">
                  Single-donor unprocessed bundles, Swiss HD transparent lace frontals, and glueless closure wigs stored inside satin pouches.
                </p>
                <Link
                  href="/category/hair-extensions"
                  className="mt-7 inline-flex items-center gap-2 border border-[#161311] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] hover:bg-[#161311] hover:text-[#f7f4ef]"
                >
                  Shop All Hair <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {(hairSpotlightOne || hairSpotlightTwo) && (
                <div className="mt-8 grid grid-cols-2 gap-4">
                  {hairSpotlightOne && (
                    <img
                      src={hairSpotlightOne.primaryImage}
                      alt={hairSpotlightOne.title}
                      referrerPolicy="no-referrer"
                      className="aspect-[3/4] w-full object-cover clip-corner-tr"
                    />
                  )}
                  {hairSpotlightTwo && (
                    <img
                      src={hairSpotlightTwo.primaryImage}
                      alt={hairSpotlightTwo.title}
                      referrerPolicy="no-referrer"
                      className="aspect-[3/4] w-full object-cover clip-corner-bl"
                    />
                  )}
                </div>
              )}
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
              {hairCollection.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. CUSTOMER TESTIMONIALS (real approved reviews only) */}
      {reviews.length > 0 && (
        <>
          <FacetDivider topColor="#f7f4ef" bottomColor="#ede8df" />
          <section className="bg-[#ede8df]">
            <div className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
              <div className="text-center">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
                  Client Reflections
                </p>
                <h2 className="mt-2 font-serif text-3xl font-medium sm:text-4xl">Worn Across Continents</h2>
              </div>
              <div className="mt-12 grid gap-6 md:grid-cols-3">
                {reviews.map((r) => (
                  <figure key={r.id} className="flex flex-col justify-between border border-[#d6cec2] bg-[#f7f4ef] p-8 clip-corner-tr">
                    <blockquote className="font-serif text-xl italic leading-relaxed text-[#161311]">
                      &ldquo;{r.body}&rdquo;
                    </blockquote>
                    <figcaption className="mt-6 border-t border-[#d6cec2] pt-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#161311]">
                        {r.authorName}
                      </p>
                      <Link
                        href={`/product/${r.product.slug}`}
                        className="mt-1 block font-mono text-[11px] text-[#6e542e] hover:underline"
                      >
                        {r.product.title}
                      </Link>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* 11. NEWSLETTER BAND */}
      <section className="border-y border-[#d6cec2] bg-[#f7f4ef]">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 px-6 py-16 lg:flex-row lg:items-center lg:px-10">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
              The Private List
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium">First access to small-batch drops.</h2>
            <p className="mt-2 text-sm text-[#635a52]">
              Seasonal lookbooks, restock alerts on virgin hair lengths, and quiet client invitations.
            </p>
          </div>
          <NewsletterForm />
        </div>
      </section>

      {/* 12. SOCIAL / EDITORIAL LOOKBOOK GRID (live active products) */}
      {lookbookProducts.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
                @tramea.atelier
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium">In the Frame</h2>
            </div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#635a52]">
              Lagos · London · Paris
            </p>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {lookbookProducts.map((product) => (
              <Link
                key={product.id}
                href={`/product/${product.slug}`}
                className="group relative aspect-[3/4] overflow-hidden bg-[#ede8df]"
              >
                <img
                  src={product.primaryImage}
                  alt={product.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-[#161311]/80 px-3 py-2 text-[10px] font-medium uppercase tracking-[0.12em] text-[#f7f4ef] opacity-0 transition group-hover:opacity-100">
                  <span className="line-clamp-1">{product.title}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
