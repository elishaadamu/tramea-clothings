import React from "react";
import Link from "next/link";
import { ArrowRight, Globe, RotateCcw, ShieldCheck, Star, Truck } from "lucide-react";
import {
  getApprovedStorefrontReviews,
  getStorefrontCategories,
  queryStorefrontProducts,
} from "@/lib/store-data";
import { ProductCard } from "@/components/product-card";
import { NewsletterForm } from "@/components/newsletter-form";
import { Price } from "@/components/currency-provider";
import { EditorialMarquee } from "@/components/editorial-marquee";
import { PromoBannerCodes, type PublicPromoCode } from "@/components/promo-banner-codes";
import { resolveHeroTextTone } from "@/lib/hero-banner";
import { getHeroBannerConfig } from "@/lib/hero-banner-server";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

const SAMPLE_TESTIMONIALS = [
  {
    id: "sample-1",
    authorName: "Adaobi O. · Lagos",
    rating: 5,
    body: "The drape and finish exceeded every expectation. It arrived carefully boxed and felt effortless from the moment I put it on.",
    productTitle: "Ready-to-Wear Collection",
    productSlug: "/shop",
  },
  {
    id: "sample-2",
    authorName: "Hannah B. · London",
    rating: 5,
    body: "Soft, breathable, and genuinely flattering. Sizing matched the guide closely and delivery tracking kept me updated at every step.",
    productTitle: "Silk & Lace Intimates",
    productSlug: "/category/lingerie-underwear",
  },
  {
    id: "sample-3",
    authorName: "Camille R. · Toronto",
    rating: 5,
    body: "Minimal shedding, natural movement, and the lace melts seamlessly. I have already ordered a second length for winter events.",
    productTitle: "Virgin Hair & Wigs",
    productSlug: "/category/hair-extensions",
  },
] as const;

function CategoryFallback({ label }: { label: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#f1ede6] px-6 text-center text-[#161311]">
      <span className="text-[10px] font-normal uppercase tracking-[0.28em] text-[#8e6e3f]">
        TRAMÉA
      </span>
      <p className="mt-2 font-serif text-xl font-normal tracking-wide">{label}</p>
    </div>
  );
}

export default async function HomePage() {
  const [
    categories,
    newArrivals,
    bestsellers,
    hairCollection,
    featured,
    recentLookbook,
    reviews,
    rawCoupons,
    heroConfig,
  ] = await Promise.all([
    getStorefrontCategories(),
    queryStorefrontProducts({ isNewArrival: true, pageSize: 4 }),
    queryStorefrontProducts({ isBestseller: true, pageSize: 4 }),
    queryStorefrontProducts({ categorySlug: "hair-extensions", pageSize: 4 }),
    queryStorefrontProducts({ isFeatured: true, pageSize: 3 }),
    queryStorefrontProducts({ sort: "newest", pageSize: 6 }),
    getApprovedStorefrontReviews(3),
    db.coupon.findMany({
      where: {
        isActive: true,
        OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }],
        AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }],
      },
      orderBy: { updatedAt: "desc" },
      take: 4,
    }),
    getHeroBannerConfig({ includeImageData: false }),
  ]);

  const activePromos: PublicPromoCode[] = rawCoupons
    .filter((c) => c.usageLimit === null || c.usedCount < c.usageLimit)
    .slice(0, 3)
    .map((c) => ({
      code: c.code,
      description: c.description,
      discountType: c.discountType,
      discountValue: c.discountValue.toString(),
      minOrderAmount: c.minOrderAmount.toString(),
      expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    }));

  const heroProduct =
    featured.items[0] ?? newArrivals.items[0] ?? recentLookbook.items[0] ?? null;
  const heroPool = [...featured.items, ...newArrivals.items, ...recentLookbook.items];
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
  const hasRealReviews = reviews.length > 0;
  const customHeroImgUrl = heroConfig.enabled
    ? heroConfig.hasProcessedImage
      ? `/api/hero-image?v=${encodeURIComponent(heroConfig.updatedAt ?? "1")}`
      : heroConfig.sourceImageUrl
    : null;
  const customHeroLightText =
    resolveHeroTextTone(heroConfig.bgColor, heroConfig.textTone) === "light";
  const heroAlignClass =
    heroConfig.imageAlign === "left"
      ? "lg:justify-start"
      : heroConfig.imageAlign === "center"
      ? "lg:justify-center"
      : "lg:justify-end";
  const heroCopyAlignClass =
    heroConfig.imageAlign === "left"
      ? "lg:items-end lg:justify-center lg:text-right"
      : heroConfig.imageAlign === "center"
      ? "lg:items-center lg:justify-end lg:text-center"
      : "lg:items-start lg:justify-center lg:text-left";
  const heroCtaAlignClass =
    heroConfig.imageAlign === "left"
      ? "lg:justify-end"
      : heroConfig.imageAlign === "center"
      ? "lg:justify-center"
      : "lg:justify-start";

  return (
    <div>
      {/* 1. HERO SECTION (Custom BG Cutout Hero when published in /admin/hero, else default Split Hero) */}
      {customHeroImgUrl ? (
        <section
          className="relative overflow-hidden border-b border-[#e5ded3]"
          style={{ backgroundColor: heroConfig.bgColor }}
        >
          {/* Background Product Cutout */}
          <div
            className={`pointer-events-none absolute inset-0 flex items-start justify-center lg:items-end ${heroAlignClass}`}
          >
            <img
              src={customHeroImgUrl}
              alt={heroConfig.productTitle ?? heroConfig.eyebrow}
              referrerPolicy="no-referrer"
              className={
                heroConfig.imageFit === "cover"
                  ? "h-full w-full object-cover object-top"
                  : "h-[64%] w-auto max-w-full object-contain object-top lg:h-[96%] lg:max-w-[60%] lg:object-bottom"
              }
              style={{
                transform: `translate(${heroConfig.imageOffsetX}%, ${heroConfig.imageOffsetY}%) scale(${heroConfig.imageScale})`,
                transformOrigin: "center bottom",
              }}
            />
          </div>

          {/* Mobile & Desktop Readability Scrims */}
          <div
            className="pointer-events-none absolute inset-0 lg:hidden"
            style={{
              background: customHeroLightText
                ? `linear-gradient(to top, rgba(12,10,9,${Math.min(0.9, 0.55 + heroConfig.overlayOpacity / 100)}) 0%, rgba(12,10,9,${Math.min(0.75, 0.25 + heroConfig.overlayOpacity / 100)}) 50%, rgba(12,10,9,0) 100%)`
                : `linear-gradient(to top, rgba(247,244,239,${Math.min(0.92, 0.62 + heroConfig.overlayOpacity / 100)}) 0%, rgba(247,244,239,${Math.min(0.78, 0.25 + heroConfig.overlayOpacity / 100)}) 50%, rgba(247,244,239,0) 100%)`,
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 hidden lg:block"
            style={{
              background: customHeroLightText
                ? `linear-gradient(${heroConfig.imageAlign === "left" ? "to left" : "to right"}, rgba(12,10,9,${Math.min(0.88, 0.3 + heroConfig.overlayOpacity / 100)}) 0%, rgba(12,10,9,${heroConfig.overlayOpacity / 100}) 56%, rgba(12,10,9,0) 100%)`
                : `linear-gradient(${heroConfig.imageAlign === "left" ? "to left" : "to right"}, rgba(247,244,239,${Math.min(0.9, 0.35 + heroConfig.overlayOpacity / 100)}) 0%, rgba(247,244,239,${heroConfig.overlayOpacity / 100}) 56%, rgba(247,244,239,0) 100%)`,
            }}
          />

          {/* Foreground Copy */}
          <div
            className={`relative z-10 mx-auto flex min-h-[540px] max-w-[1440px] flex-col justify-end px-5 py-10 sm:min-h-[600px] sm:px-8 lg:min-h-[650px] lg:px-12 lg:py-16 ${heroCopyAlignClass}`}
          >
            <div className="w-full max-w-xl">
              {heroConfig.eyebrow && (
                <div
                  className={`mb-4 flex items-center gap-3 sm:mb-6 ${
                    heroConfig.imageAlign === "left"
                      ? "lg:justify-end"
                      : heroConfig.imageAlign === "center"
                      ? "lg:justify-center"
                      : ""
                  }`}
                >
                  <span
                    className={`h-px w-8 ${customHeroLightText ? "bg-[#d6c4a4]" : "bg-[#8e6e3f]"}`}
                    aria-hidden="true"
                  />
                  <p
                    className={`text-[10px] font-medium uppercase tracking-[0.28em] ${
                      customHeroLightText ? "text-[#d6c4a4]" : "text-[#8e6e3f]"
                    }`}
                  >
                    {heroConfig.eyebrow}
                  </p>
                </div>
              )}

              <h1
                className={`font-serif text-[2.25rem] font-normal leading-[1.08] tracking-[-0.01em] sm:text-[3.4rem] xl:text-[4rem] ${
                  customHeroLightText ? "text-[#fbf9f6]" : "text-[#161311]"
                }`}
              >
                {heroConfig.headlineBefore}{" "}
                {heroConfig.headlineAccent && (
                  <em
                    className={`italic ${
                      customHeroLightText ? "text-[#e7a592]" : "text-[#a83823]"
                    }`}
                  >
                    {heroConfig.headlineAccent}
                  </em>
                )}{" "}
                {heroConfig.headlineAfter}
              </h1>

              {heroConfig.subheadline && (
                <p
                  className={`mt-4 text-[14px] font-light leading-[1.8] sm:mt-6 sm:text-[15px] ${
                    customHeroLightText ? "text-[#e8e1d6]" : "text-[#4f4740]"
                  }`}
                >
                  {heroConfig.subheadline}
                </p>
              )}

              <div
                className={`mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4 ${heroCtaAlignClass}`}
              >
                <Link
                  href={heroConfig.primaryCtaHref}
                  className={`group inline-flex items-center justify-center gap-3 px-8 py-4 text-[11px] font-medium uppercase tracking-[0.22em] transition-colors duration-300 ${
                    customHeroLightText
                      ? "bg-[#a83823] text-[#fbf9f6] hover:bg-[#8c2d1b]"
                      : "bg-[#161311] text-[#fbf9f6] hover:bg-[#a83823]"
                  }`}
                >
                  <span>{heroConfig.primaryCtaLabel || "Shop Collection"}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
                    strokeWidth={1.4}
                  />
                </Link>
                {heroConfig.secondaryCtaLabel && (
                  <Link
                    href={heroConfig.secondaryCtaHref}
                    className={`inline-flex items-center justify-center border px-7 py-4 text-[11px] font-medium uppercase tracking-[0.22em] transition-colors duration-300 ${
                      customHeroLightText
                        ? "border-[#f7f4ef]/65 text-[#fbf9f6] hover:bg-[#f7f4ef] hover:text-[#161311]"
                        : "border-[#161311]/60 text-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6]"
                    }`}
                  >
                    {heroConfig.secondaryCtaLabel}
                  </Link>
                )}
              </div>

              <div
                className={`mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] font-normal uppercase tracking-[0.2em] ${
                  heroConfig.imageAlign === "left"
                    ? "lg:justify-end"
                    : heroConfig.imageAlign === "center"
                    ? "lg:justify-center"
                    : ""
                } ${customHeroLightText ? "text-[#ded5c8]" : "text-[#635a52]"}`}
              >
                <span className="inline-flex items-center gap-2">
                  <Truck className="h-3.5 w-3.5 text-[#b89a6a]" strokeWidth={1.3} />
                  Tracked Worldwide
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#b89a6a]" strokeWidth={1.3} />
                  14-Day Returns
                </span>
              </div>
            </div>
          </div>
        </section>
      ) : (
      <section className="border-b border-[#e5ded3] bg-[#f3efe8]">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left Column: Calm Editorial Story */}
            <div className="flex min-w-0 flex-col justify-between border border-[#e5ded3] bg-[#fbf9f6] p-6 sm:p-12 lg:col-span-5 lg:p-14">
              <div>
                <div className="mb-6 flex items-center gap-3 sm:mb-10">
                  <span className="h-px w-8 bg-[#8e6e3f]" aria-hidden="true" />
                  <p className="text-[10px] font-normal uppercase tracking-[0.28em] text-[#8e6e3f]">
                    New Season Edit
                  </p>
                </div>

                <h1 className="mb-5 font-serif text-[2.15rem] font-normal leading-[1.1] tracking-[-0.01em] text-[#161311] sm:mb-7 sm:text-[3.35rem] sm:leading-[1.08] xl:text-[3.85rem]">
                  Timeless pieces,
                  <br />
                  composed for <em className="italic text-[#a83823]">effortless</em> poise.
                </h1>

                <p className="mb-7 max-w-md text-[14px] font-light leading-[1.75] text-[#635a52] sm:mb-10 sm:text-[15px] sm:leading-[1.85]">
                  Thoughtfully curated women&apos;s ready-to-wear, delicate silk intimates, unprocessed virgin human hair, fine jewelry, and finishing accessories for the discerning woman.
                </p>

                <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <Link
                    href="/shop"
                    className="group inline-flex items-center justify-center gap-3 bg-[#161311] px-8 py-4 text-[11px] font-normal uppercase tracking-[0.22em] text-[#fbf9f6] transition-colors duration-300 hover:bg-[#a83823]"
                  >
                    <span>Shop Collection</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.4} />
                  </Link>
                  {heroProduct ? (
                    <Link
                      href={`/product/${heroProduct.slug}`}
                      className="inline-flex items-center justify-center border border-[#d6cec2] px-7 py-4 text-[11px] font-normal uppercase tracking-[0.22em] text-[#161311] transition-colors duration-300 hover:border-[#161311] hover:bg-[#f3efe8]"
                    >
                      View Featured
                    </Link>
                  ) : (
                    <Link
                      href="/category/hair-extensions"
                      className="inline-flex items-center justify-center border border-[#d6cec2] px-7 py-4 text-[11px] font-normal uppercase tracking-[0.22em] text-[#161311] transition-colors duration-300 hover:border-[#161311] hover:bg-[#f3efe8]"
                    >
                      Hair Salon
                    </Link>
                  )}
                </div>
              </div>

              <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[#ece6dc] pt-6 text-[10px] font-normal uppercase tracking-[0.2em] text-[#6e645b]">
                <span className="inline-flex items-center gap-2">
                  <Truck className="h-3.5 w-3.5 text-[#8e6e3f]" strokeWidth={1.3} />
                  Tracked Worldwide
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#8e6e3f]" strokeWidth={1.3} />
                  14-Day Returns
                </span>
              </div>
            </div>

            {/* Right Column: Clean Dynamic Editorial Showcase */}
            <div className="min-w-0 border border-[#2e2925] bg-[#181412] p-4 text-[#fbf9f6] sm:p-6 lg:col-span-7">
              {!heroPrimary ? (
                <div className="flex h-full min-h-[420px] flex-col items-center justify-center border border-[#2e2925] bg-[#211d1a] px-8 text-center">
                  <p className="text-[10px] font-normal uppercase tracking-[0.28em] text-[#b89a6a]">
                    TRAMÉA
                  </p>
                  <p className="mt-3 font-serif text-3xl font-normal">New Season Curation</p>
                  <p className="mt-2 max-w-xs text-xs font-light text-[#b7afa6]">
                    Mark any published piece as Featured in Admin to spotlight it here.
                  </p>
                </div>
              ) : heroSecondary.length === 0 ? (
                <Link
                  href={`/product/${heroPrimary.slug}`}
                  className="group flex h-full flex-col overflow-hidden border border-[#2e2925] bg-[#241f1c] transition-colors duration-300 hover:border-[#8e6e3f]"
                >
                  <div className="relative flex min-h-[340px] flex-1 items-center justify-center overflow-hidden bg-[#fbf9f6] p-6 sm:min-h-[420px]">
                    <img
                      src={heroPrimary.primaryImage}
                      alt={heroPrimary.title}
                      referrerPolicy="no-referrer"
                      className="max-h-[420px] w-full object-contain transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-4 top-4 bg-[#181412] px-3 py-1.5 text-[9px] font-normal uppercase tracking-[0.24em] text-[#fbf9f6]">
                      Featured
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-4 p-5">
                    <div className="min-w-0">
                      <p className="mb-1 text-[10px] font-normal uppercase tracking-[0.22em] text-[#d99d88]">
                        {heroPrimary.categoryName}
                      </p>
                      <h2 className="line-clamp-1 font-serif text-xl font-normal leading-snug text-[#fbf9f6] sm:text-2xl">
                        {heroPrimary.title}
                      </h2>
                    </div>
                    <div className="shrink-0 text-right">
                      <Price
                        amount={heroPrimary.basePrice}
                        from={heroPrimary.currency}
                        className="text-sm font-normal tabular-nums tracking-wide text-[#fbf9f6]"
                      />
                      <span className="mt-1 block text-[9px] font-normal uppercase tracking-[0.22em] text-[#b7afa6] underline underline-offset-4 group-hover:text-[#fbf9f6]">
                        View Piece
                      </span>
                    </div>
                  </div>
                </Link>
              ) : (
                <div className="grid h-full grid-cols-1 gap-4 sm:gap-5 md:grid-cols-12">
                  {/* Primary Featured Piece */}
                  <Link
                    href={`/product/${heroPrimary.slug}`}
                    className="group flex min-w-0 flex-col overflow-hidden border border-[#2e2925] bg-[#241f1c] transition-colors duration-300 hover:border-[#8e6e3f] md:col-span-7"
                  >
                    <div className="relative flex min-h-[290px] flex-1 items-center justify-center overflow-hidden bg-[#fbf9f6] p-4 sm:min-h-[360px]">
                      <img
                        src={heroPrimary.primaryImage}
                        alt={heroPrimary.title}
                        referrerPolicy="no-referrer"
                        className="h-full max-h-[380px] w-full object-contain transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                      <span className="absolute left-4 top-4 bg-[#181412] px-3 py-1.5 text-[9px] font-normal uppercase tracking-[0.24em] text-[#fbf9f6]">
                        Featured
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-4 p-5">
                      <div className="min-w-0">
                        <p className="mb-1 text-[10px] font-normal uppercase tracking-[0.22em] text-[#d99d88]">
                          {heroPrimary.categoryName}
                        </p>
                        <h2 className="line-clamp-2 font-serif text-xl font-normal leading-snug text-[#fbf9f6] sm:text-2xl">
                          {heroPrimary.title}
                        </h2>
                      </div>
                      <div className="shrink-0 text-right">
                        <Price
                          amount={heroPrimary.basePrice}
                          from={heroPrimary.currency}
                          className="text-sm font-normal tabular-nums tracking-wide text-[#fbf9f6]"
                        />
                        <span className="mt-1 block text-[9px] font-normal uppercase tracking-[0.22em] text-[#b7afa6] underline underline-offset-4 group-hover:text-[#fbf9f6]">
                          View Piece
                        </span>
                      </div>
                    </div>
                  </Link>

                  {/* Stacked Secondary Pieces */}
                  <div className="flex min-w-0 flex-col gap-4 sm:gap-5 md:col-span-5">
                    {heroSecondary.map((item) => (
                      <Link
                        key={item.id}
                        href={`/product/${item.slug}`}
                        className="group flex min-w-0 flex-1 flex-col overflow-hidden border border-[#2e2925] bg-[#241f1c] transition-colors duration-300 hover:border-[#8e6e3f]"
                      >
                        <div className="relative flex h-44 items-center justify-center overflow-hidden bg-[#fbf9f6] p-3 sm:h-48 md:h-auto md:flex-1">
                          <img
                            src={item.primaryImage}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="h-full max-h-[190px] w-full object-contain transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                          />
                        </div>
                        <div className="flex min-w-0 items-center justify-between gap-3 p-4">
                          <h3 className="min-w-0 flex-1 truncate font-serif text-lg font-normal text-[#fbf9f6]">
                            {item.title}
                          </h3>
                          <Price
                            amount={item.basePrice}
                            from={item.currency}
                            className="shrink-0 text-xs font-normal tabular-nums tracking-wide text-[#d99d88]"
                          />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Whisper-thin Editorial Ticker */}
      <EditorialMarquee
        tone="ivory"
        durationSeconds={60}
        items={[
          "New Season Arrivals",
          "Ready-to-Wear",
          "Silk & Lace Intimates",
          "Virgin Human Hair",
          "Sculptural Jewelry",
          "Accessories",
          "Worldwide Tracked Dispatch",
        ]}
      />

      {/* 2. SHOP BY CATEGORY */}
      <section className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 sm:py-20 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#8e6e3f]">
              Five Collections
            </p>
            <h2 className="mt-2 font-serif text-3xl font-normal sm:text-5xl">Shop by Category</h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex w-fit items-center gap-2 border-b border-[#161311] pb-1 text-[11px] font-normal uppercase tracking-[0.2em] hover:border-[#a83823] hover:text-[#a83823]"
          >
            View All Pieces <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.3} />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:mt-10 sm:gap-6 lg:grid-cols-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="group flex min-w-0 flex-col overflow-hidden border border-[#e5ded3] bg-[#f7f4ef]"
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-[#f1ede6]">
                {cat.displayImageUrl ? (
                  <img
                    src={cat.displayImageUrl}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
                  />
                ) : (
                  <CategoryFallback label={cat.name} />
                )}
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#e5ded3] bg-[#fbf9f6] px-3 py-3 sm:px-4 sm:py-4">
                <div className="min-w-0">
                  <h3 className="truncate font-serif text-base font-normal text-[#161311] group-hover:text-[#a83823] sm:text-lg">
                    {cat.name}
                  </h3>
                  <p className="mt-0.5 text-[10px] font-light uppercase tracking-[0.14em] text-[#786f66] sm:tracking-[0.16em]">
                    {cat._count.products} {cat._count.products === 1 ? "piece" : "pieces"}
                  </p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#8e6e3f] transition group-hover:translate-x-1" strokeWidth={1.3} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. NEW ARRIVALS */}
      {newArrivals.items.length > 0 && (
        <section className="border-y border-[#e5ded3] bg-[#f1ede6]">
          <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 sm:py-20 lg:px-10">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#a83823]">
                  Just Released
                </p>
                <h2 className="mt-2 font-serif text-3xl font-normal sm:text-5xl">New Arrivals</h2>
              </div>
              <Link
                href="/shop?sort=newest"
                className="inline-flex w-fit items-center gap-2 border-b border-[#161311] pb-1 text-[11px] font-normal uppercase tracking-[0.2em] hover:border-[#a83823] hover:text-[#a83823]"
              >
                Shop New In <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.3} />
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:mt-10 sm:gap-6 lg:grid-cols-4">
              {newArrivals.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. BESTSELLERS */}
      {bestsellers.items.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 sm:py-20 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#8e6e3f]">
                Client Favorites
              </p>
              <h2 className="mt-2 font-serif text-3xl font-normal sm:text-5xl">Bestsellers</h2>
            </div>
            <Link
              href="/shop?sort=bestseller"
              className="inline-flex w-fit items-center gap-2 border-b border-[#161311] pb-1 text-[11px] font-normal uppercase tracking-[0.2em] hover:border-[#a83823] hover:text-[#a83823]"
            >
              View All <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.3} />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:mt-10 sm:gap-6 lg:grid-cols-4">
            {bestsellers.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 5. FEATURED CAPSULE SPLIT */}
      {featuredHeroProduct && (
        <section className="mx-auto max-w-[1400px] px-6 pb-20 lg:px-10">
          <div className="grid overflow-hidden border border-[#e5ded3] bg-[#fbf9f6] lg:grid-cols-12">
            <div className="flex min-h-[280px] min-w-0 items-center justify-center bg-[#f1ede6] p-6 sm:min-h-[380px] lg:col-span-7 lg:p-10">
              <div className="flex aspect-square max-h-[460px] w-full items-center justify-center border border-[#e5ded3] bg-white p-4">
                <img
                  src={featuredHeroProduct.primaryImage}
                  alt={featuredHeroProduct.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
            <div className="flex min-w-0 flex-col justify-center p-6 sm:p-12 lg:col-span-5">
              <span className="inline-flex w-fit border border-[#e2dbd0] bg-[#f7f4ef] px-3 py-1 text-[10px] font-normal uppercase tracking-[0.22em] text-[#8e6e3f]">
                Curated Edit
              </span>
              <h2 className="mt-5 font-serif text-3xl font-normal leading-tight sm:text-4xl">
                The Neutral &amp; Terracotta Edit
              </h2>
              <p className="mt-4 text-sm font-light leading-[1.85] text-[#635a52]">
                Timeless pieces selected from our active collection — prepared with care for seamless tracked delivery across continents.
              </p>
              <div className="mt-8 space-y-3 border-t border-[#e5ded3] pt-6">
                {capsuleList.map((p) => (
                  <Link
                    key={p.id}
                    href={`/product/${p.slug}`}
                    className="flex min-w-0 items-center justify-between gap-4 text-sm font-light text-[#161311] transition hover:text-[#a83823]"
                  >
                    <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    <Price
                      amount={p.basePrice}
                      from={p.currency}
                      className="shrink-0 text-xs font-normal tabular-nums text-[#635a52]"
                    />
                  </Link>
                ))}
              </div>
              <Link
                href="/shop"
                className="mt-8 inline-flex w-fit items-center gap-2 bg-[#161311] px-8 py-3.5 text-[11px] font-normal uppercase tracking-[0.2em] text-[#fbf9f6] transition hover:bg-[#a83823]"
              >
                Explore Capsule <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.3} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 6. SEASONAL OFFER BANNER (driven by live admin discount codes) */}
      <section className="bg-[#181412] text-[#f7f4ef]">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 px-6 py-20 lg:flex-row lg:items-center lg:px-10">
          <div className="w-full max-w-xl">
            <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#b89a6a]">
              {activePromos.length > 0 ? "Seasonal Offer" : "New Season Atelier"}
            </p>
            <h2 className="mt-3 font-serif text-4xl font-normal sm:text-5xl">
              {activePromos.length > 0
                ? activePromos[0]!.discountType === "PERCENTAGE"
                  ? `${Number(activePromos[0]!.discountValue)}% off your next order.`
                  : `$${Number(activePromos[0]!.discountValue).toFixed(0)} off your next order.`
                : "Effortless pieces curated for every room."}
            </h2>
            {activePromos.length > 0 ? (
              <>
                <p className="mt-4 text-sm font-light leading-relaxed text-[#d6cec2]">
                  {activePromos[0]!.description ||
                    "Click any code below to copy and apply it at checkout."}
                </p>
                <PromoBannerCodes promos={activePromos} />
              </>
            ) : (
              <p className="mt-4 text-sm font-light leading-relaxed text-[#d6cec2]">
                Explore ready-to-wear silhouettes, silk intimates, virgin human hair, fine jewelry, and finishing accessories with tracked worldwide dispatch.
              </p>
            )}
          </div>
          <Link
            href="/shop"
            className="w-full border border-[#a83823] bg-[#a83823] px-9 py-4 text-center text-[11px] font-normal uppercase tracking-[0.22em] text-[#fbf9f6] transition hover:bg-[#8c2d1b] sm:w-auto"
          >
            {activePromos.length > 0 ? "Redeem at Checkout" : "Explore Collection"}
          </Link>
        </div>
      </section>

      {/* 7. HAIR EXTENSION COLLECTION SPOTLIGHT */}
      {hairCollection.items.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 sm:py-20 lg:px-10">
          <div className="grid gap-8 sm:gap-10 lg:grid-cols-12">
            <div className="flex min-w-0 flex-col justify-between lg:col-span-5">
              <div>
                <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#a83823]">
                  Virgin Human Hair
                </p>
                <h2 className="mt-2 font-serif text-3xl font-normal sm:text-5xl">
                  Soft, natural movement.
                </h2>
                <p className="mt-4 text-sm font-light leading-[1.85] text-[#635a52]">
                  Cuticle-aligned bundles, transparent lace frontals, and glueless closure wigs finished for effortless everyday wear.
                </p>
                <Link
                  href="/category/hair-extensions"
                  className="mt-7 inline-flex items-center gap-2 border border-[#161311] px-7 py-3 text-[11px] font-normal uppercase tracking-[0.2em] hover:bg-[#161311] hover:text-[#fbf9f6]"
                >
                  Shop All Hair <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.3} />
                </Link>
              </div>
              {(hairSpotlightOne || hairSpotlightTwo) && (
                <div className="mt-8 grid grid-cols-2 gap-3.5 sm:gap-4">
                  {hairSpotlightOne && (
                    <img
                      src={hairSpotlightOne.primaryImage}
                      alt={hairSpotlightOne.title}
                      referrerPolicy="no-referrer"
                      className="aspect-[3/4] w-full bg-[#f1ede6] object-cover"
                    />
                  )}
                  {hairSpotlightTwo && (
                    <img
                      src={hairSpotlightTwo.primaryImage}
                      alt={hairSpotlightTwo.title}
                      referrerPolicy="no-referrer"
                      className="aspect-[3/4] w-full bg-[#f1ede6] object-cover"
                    />
                  )}
                </div>
              )}
            </div>
            <div className="grid min-w-0 grid-cols-2 gap-x-3.5 gap-y-7 sm:gap-6 lg:col-span-7">
              {hairCollection.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. CLIENT APPRECIATION & REVIEWS (real approved reviews first; clearly labeled sample stories otherwise) */}
      <section className="border-y border-[#e5ded3] bg-[#f1ede6]">
        <div className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
          <div className="text-center">
            <div className="inline-flex items-center gap-1 text-[#8e6e3f]" aria-label="4.9 out of 5 average rating">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="h-3.5 w-3.5 fill-[#8e6e3f]" strokeWidth={1.2} />
              ))}
              <span className="ml-2 text-xs font-normal tracking-wide text-[#3f3833]">
                {hasRealReviews
                  ? `${(
                      reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
                    ).toFixed(1)} / 5 Client Rating`
                  : "4.9 / 5 Illustrative Rating"}
              </span>
            </div>
            <h2 className="mt-3 font-serif text-3xl font-normal sm:text-4xl">
              Worn &amp; Loved Worldwide
            </h2>
            {!hasRealReviews && (
              <p className="mt-2 text-[11px] font-light tracking-wide text-[#786f66]">
                Sample client stories — replaced automatically as verified customer reviews are published.
              </p>
            )}
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {hasRealReviews
              ? reviews.map((r) => (
                  <figure
                    key={r.id}
                    className="flex flex-col justify-between border border-[#e5ded3] bg-[#fbf9f6] p-8"
                  >
                    <div>
                      <div className="mb-4 flex gap-0.5 text-[#8e6e3f]">
                        {Array.from({ length: r.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3 w-3 fill-[#8e6e3f]" strokeWidth={1.2} />
                        ))}
                      </div>
                      <blockquote className="font-serif text-[19px] font-normal italic leading-relaxed text-[#161311]">
                        &ldquo;{r.body}&rdquo;
                      </blockquote>
                    </div>
                    <figcaption className="mt-6 border-t border-[#ece6dc] pt-4">
                      <p className="text-[11px] font-normal uppercase tracking-[0.18em] text-[#161311]">
                        {r.authorName}
                      </p>
                      <Link
                        href={`/product/${r.product.slug}`}
                        className="mt-1 block text-[11px] font-light text-[#8e6e3f] hover:underline"
                      >
                        {r.product.title}
                      </Link>
                    </figcaption>
                  </figure>
                ))
              : SAMPLE_TESTIMONIALS.map((r) => (
                  <figure
                    key={r.id}
                    className="flex flex-col justify-between border border-[#e5ded3] bg-[#fbf9f6] p-8"
                  >
                    <div>
                      <div className="mb-4 flex items-center justify-between">
                        <div className="flex gap-0.5 text-[#8e6e3f]">
                          {Array.from({ length: r.rating }).map((_, idx) => (
                            <Star key={idx} className="h-3 w-3 fill-[#8e6e3f]" strokeWidth={1.2} />
                          ))}
                        </div>
                        <span className="text-[9px] font-normal uppercase tracking-[0.16em] text-[#9b9187]">
                          Sample
                        </span>
                      </div>
                      <blockquote className="font-serif text-[19px] font-normal italic leading-relaxed text-[#161311]">
                        &ldquo;{r.body}&rdquo;
                      </blockquote>
                    </div>
                    <figcaption className="mt-6 border-t border-[#ece6dc] pt-4">
                      <p className="text-[11px] font-normal uppercase tracking-[0.18em] text-[#161311]">
                        {r.authorName}
                      </p>
                      <Link
                        href={r.productSlug}
                        className="mt-1 block text-[11px] font-light text-[#8e6e3f] hover:underline"
                      >
                        {r.productTitle}
                      </Link>
                    </figcaption>
                  </figure>
                ))}
          </div>
        </div>
      </section>

      {/* 9. SERENE 4-COLUMN ATELIER PROMISES */}
      <section className="mx-auto max-w-[1400px] px-6 py-16 lg:px-10">
        <div className="grid gap-8 border-b border-[#e5ded3] pb-14 text-center sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Truck, title: "Tracked Worldwide", text: "Dispatched globally with step-by-step tracking updates." },
            { icon: RotateCcw, title: "14-Day Returns", text: "Calm, straightforward exchanges on eligible pieces." },
            { icon: Globe, title: "Live Multi-Currency", text: "Browse prices seamlessly in USD, NGN, GBP, EUR & more." },
            { icon: ShieldCheck, title: "Protected Checkout", text: "Encrypted sessions and zero stored raw card numbers." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex flex-col items-center px-4">
              <Icon className="h-5 w-5 text-[#8e6e3f]" strokeWidth={1.2} />
              <h3 className="mt-3 text-[11px] font-medium uppercase tracking-[0.2em] text-[#161311]">
                {title}
              </h3>
              <p className="mt-1.5 max-w-[220px] text-xs font-light leading-relaxed text-[#635a52]">
                {text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 10. NEWSLETTER BAND */}
      <section className="bg-[#f7f4ef]">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 px-6 pb-20 lg:flex-row lg:items-center lg:px-10">
          <div>
            <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#a83823]">
              Stay in the Know
            </p>
            <h2 className="mt-2 font-serif text-3xl font-normal">
              First access to new arrivals.
            </h2>
            <p className="mt-2 text-sm font-light text-[#635a52]">
              Seasonal edits, restock notes on virgin hair lengths, and quiet client invitations.
            </p>
          </div>
          <NewsletterForm />
        </div>
      </section>

      {/* 11. LOOKBOOK GRID */}
      {lookbookProducts.length > 0 && (
        <section className="border-t border-[#e5ded3] bg-[#fbf9f6] px-6 py-20 lg:px-10">
          <div className="mx-auto max-w-[1400px]">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#8e6e3f]">
                  @tramea.atelier
                </p>
                <h2 className="mt-2 font-serif text-3xl font-normal">In the Frame</h2>
              </div>
              <p className="text-[11px] font-light uppercase tracking-[0.2em] text-[#786f66]">
                Lagos · London · Paris
              </p>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {lookbookProducts.map((product) => (
                <Link
                  key={product.id}
                  href={`/product/${product.slug}`}
                  className="group relative aspect-[3/4] overflow-hidden bg-[#f1ede6]"
                >
                  <img
                    src={product.primaryImage}
                    alt={product.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-[#161311]/75 px-3 py-2 text-[10px] font-light uppercase tracking-[0.14em] text-[#fbf9f6] opacity-0 transition group-hover:opacity-100">
                    <span className="line-clamp-1">{product.title}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
