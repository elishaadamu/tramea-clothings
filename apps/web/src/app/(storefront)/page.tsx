import React from "react";
import Link from "next/link";
import { ArrowRight, Globe, RotateCcw, ShieldCheck, Star, Truck } from "lucide-react";
import {
  getAllStorefrontProducts,
  getApprovedStorefrontReviews,
  getStorefrontCategories,
} from "@/lib/store-data";
import { HomeCatalogExplorer } from "@/components/home-catalog-explorer";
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

export default async function HomePage() {
  const [
    categories,
    allProducts,
    reviews,
    rawCoupons,
    heroConfig,
  ] = await Promise.all([
    getStorefrontCategories(),
    getAllStorefrontProducts(),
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

  const heroPool = [
    ...allProducts.filter((p) => p.isFeatured),
    ...allProducts.filter((p) => p.isNewArrival),
    ...allProducts,
  ];
  const heroProduct = heroPool[0] ?? null;
  const heroShowcase: typeof allProducts = [];
  const seenHeroIds = new Set<string>();
  for (const item of heroPool) {
    if (seenHeroIds.has(item.id)) continue;
    seenHeroIds.add(item.id);
    heroShowcase.push(item);
    if (heroShowcase.length >= 3) break;
  }
  const heroPrimary = heroShowcase[0] ?? null;
  const heroSecondary = heroShowcase.slice(1, 3);
  const categoryOptions = categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    count: cat._count.products,
  }));
  const hasRealReviews = reviews.length > 0;
  const customHeroImgUrl = heroConfig.enabled
    ? heroConfig.hasProcessedImage
      ? `/api/hero-image?v=${encodeURIComponent(heroConfig.updatedAt ?? "1")}`
      : heroConfig.sourceImageUrl
    : null;
  const customHeroLightText =
    resolveHeroTextTone(heroConfig.bgColor, heroConfig.textTone) === "light";
  const heroIsCenter = heroConfig.imageAlign === "center";
  const heroIsLeft = heroConfig.imageAlign === "left";
  const heroIsCover = heroConfig.imageFit === "cover";
  const heroBackdropStyle =
    heroConfig.overlayOpacity > 0
      ? {
          backgroundColor: customHeroLightText
            ? `rgba(22, 19, 17, ${Math.min(0.85, heroConfig.overlayOpacity / 100)})`
            : `rgba(251, 249, 246, ${Math.min(0.88, heroConfig.overlayOpacity / 100)})`,
        }
      : undefined;
  const heroImageEl = customHeroImgUrl ? (
    <img
      src={customHeroImgUrl}
      alt={heroConfig.productTitle ?? heroConfig.eyebrow}
      referrerPolicy="no-referrer"
      className={
        heroIsCover
          ? "h-full w-full object-cover object-top"
          : "max-h-full w-auto max-w-full object-contain object-bottom"
      }
      style={{
        transform: `translate(${heroConfig.imageOffsetX}%, ${heroConfig.imageOffsetY}%) scale(${heroConfig.imageScale})`,
        transformOrigin: heroIsCover ? "center center" : "center bottom",
      }}
    />
  ) : null;
  const heroArchComposition = heroImageEl ? (
    <div
      className={`relative w-full ${
        heroIsCenter
          ? "max-w-[300px] sm:max-w-[340px] aspect-[4/5]"
          : "max-w-[360px] sm:max-w-[430px] lg:max-w-[500px] aspect-[4/5]"
      }`}
    >
      {heroIsCover ? (
        <>
          {/* Tilted hairline outline behind arched cover photo */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-1 left-[5%] right-[2%] top-6 rotate-[2.5deg] rounded-t-full border ${
              customHeroLightText ? "border-[#d6c4a4]/45" : "border-[#8e6e3f]/45"
            }`}
          />
          {/* Solid warm bronze arch backdrop */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-[4%] bottom-0 top-4 rounded-t-full ${
              customHeroLightText ? "bg-[#7a5b38]" : "bg-[#8b6940]"
            }`}
          />
          <div className="absolute inset-x-[6%] bottom-0 top-6 overflow-hidden rounded-t-full bg-[#e8e1d6]">
            {heroImageEl}
          </div>
        </>
      ) : (
        <>
          {/* Crisp tilted rectangular hairline frame behind the arch */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-0 left-[15%] right-[7%] top-[26%] rotate-[3.5deg] border ${
              customHeroLightText ? "border-[#d6c4a4]/45" : "border-[#8e6e3f]/45"
            }`}
          />
          {/* Smaller, offset solid bronze arch so head & limbs overlap boldly outside */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-0 left-[18%] right-[12%] top-[28%] rounded-t-full ${
              customHeroLightText ? "bg-[#7a5b38]" : "bg-[#8b6940]"
            }`}
          />
          {/* Grounded transparent cutout rising above & outside the bronze arch */}
          <div className="absolute inset-x-0 bottom-0 top-0 flex items-end justify-center overflow-visible">
            {heroImageEl}
          </div>
        </>
      )}
    </div>
  ) : null;
  const heroCopyEl = (
    <div
      className={`w-full ${heroIsCenter ? "max-w-xl text-center" : "max-w-[620px] text-left"} ${
        heroConfig.overlayOpacity > 0 ? "rounded-xl p-6 sm:p-8" : ""
      }`}
      style={heroBackdropStyle}
    >
      {heroConfig.eyebrow && (
        <div
          className={`mb-3.5 flex items-center gap-3 sm:mb-4 ${
            heroIsCenter ? "justify-center" : ""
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
        className={`font-serif text-[2.3rem] font-normal leading-[1.06] tracking-[-0.01em] sm:text-[3.35rem] xl:text-[4.25rem] ${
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
          className={`mt-4 text-[14px] font-light leading-[1.75] sm:text-[15px] ${
            customHeroLightText ? "text-[#e8e1d6]" : "text-[#4f4740]"
          }`}
        >
          {heroConfig.subheadline}
        </p>
      )}

      <div
        className={`mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-3.5 ${
          heroIsCenter ? "sm:justify-center" : "sm:justify-start"
        }`}
      >
        <Link
          href={heroConfig.primaryCtaHref}
          className={`group inline-flex items-center justify-center gap-3 rounded-md px-7 py-3.5 text-[11px] font-medium uppercase tracking-[0.22em] transition-colors duration-300 ${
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
            className={`inline-flex items-center justify-center rounded-md border px-6 py-3.5 text-[11px] font-medium uppercase tracking-[0.22em] transition-colors duration-300 ${
              customHeroLightText
                ? "border-[#f7f4ef]/60 text-[#fbf9f6] hover:bg-[#f7f4ef] hover:text-[#161311]"
                : "border-[#161311]/45 text-[#161311] hover:border-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6]"
            }`}
          >
            {heroConfig.secondaryCtaLabel}
          </Link>
        )}
      </div>

      <div
        className={`mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] font-normal uppercase tracking-[0.2em] ${
          heroIsCenter ? "justify-center" : ""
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
  );

  return (
    <div>
      {/* 1. HERO SECTION (Arched Editorial Hero — custom Hero Studio image when published, else default featured piece) */}
      {customHeroImgUrl ? (
        <section
          className="relative overflow-hidden border-b border-[#e5ded3]"
          style={{ backgroundColor: heroConfig.bgColor }}
        >
          {heroIsCenter ? (
            <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-center gap-7 px-4 pt-10 sm:px-6 lg:px-10 lg:pt-12">
              {heroCopyEl}
              <div className="flex w-full justify-center">{heroArchComposition}</div>
            </div>
          ) : (
            <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-6 px-4 pb-0 pt-8 sm:px-6 sm:pt-10 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:pt-8">
              <div
                className={`flex justify-center pb-4 lg:pb-14 ${
                  heroIsLeft
                    ? "order-2 lg:order-2 lg:col-span-7 lg:justify-end"
                    : "order-2 lg:order-1 lg:col-span-7 lg:justify-start"
                }`}
              >
                {heroCopyEl}
              </div>
              <div
                className={`flex justify-center self-end ${
                  heroIsLeft
                    ? "order-1 lg:order-1 lg:col-span-5 lg:justify-start"
                    : "order-1 lg:order-2 lg:col-span-5 lg:justify-end"
                }`}
              >
                {heroArchComposition}
              </div>
            </div>
          )}
        </section>
      ) : (
      <section className="overflow-hidden border-b border-[#e5ded3] bg-[#f3efe8]">
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:py-14">
          {/* Left Column: Serene Editorial Story */}
          <div className="order-2 flex justify-center lg:order-1 lg:col-span-7 lg:justify-start">
            <div className="w-full max-w-[620px] text-left">
              <div className="mb-4 flex items-center gap-3 sm:mb-5">
                <span className="h-px w-8 bg-[#8e6e3f]" aria-hidden="true" />
                <p className="text-[10px] font-normal uppercase tracking-[0.28em] text-[#8e6e3f]">
                  New Season Edit
                </p>
              </div>

              <h1 className="font-serif text-[2.35rem] font-normal leading-[1.06] tracking-[-0.01em] text-[#161311] sm:text-[3.4rem] xl:text-[4.25rem]">
                Timeless pieces,
                <br />
                composed for <em className="italic text-[#a83823]">effortless</em> poise.
              </h1>

              <p className="mt-4 max-w-lg text-[14px] font-light leading-[1.75] text-[#635a52] sm:text-[15px] sm:leading-[1.85]">
                Thoughtfully curated women&apos;s ready-to-wear, delicate silk intimates, unprocessed virgin human hair, fine jewelry, and finishing accessories for the discerning woman.
              </p>

              <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-3.5">
                <Link
                  href="/shop"
                  className="group inline-flex items-center justify-center gap-3 rounded-md bg-[#161311] px-7 py-3.5 text-[11px] font-normal uppercase tracking-[0.22em] text-[#fbf9f6] transition-colors duration-300 hover:bg-[#a83823]"
                >
                  <span>Explore Collection</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.4} />
                </Link>
                {heroProduct ? (
                  <Link
                    href={`/product/${heroProduct.slug}`}
                    className="inline-flex items-center justify-center rounded-md border border-[#d6cec2] bg-[#fbf9f6] px-6 py-3.5 text-[11px] font-normal uppercase tracking-[0.22em] text-[#161311] transition-colors duration-300 hover:border-[#161311] hover:bg-white"
                  >
                    View Featured
                  </Link>
                ) : (
                  <Link
                    href="/category/hair-extensions"
                    className="inline-flex items-center justify-center rounded-md border border-[#d6cec2] bg-[#fbf9f6] px-6 py-3.5 text-[11px] font-normal uppercase tracking-[0.22em] text-[#161311] transition-colors duration-300 hover:border-[#161311] hover:bg-white"
                  >
                    Hair Salon
                  </Link>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2.5 border-t border-[#e5ded3] pt-5 text-[10px] font-normal uppercase tracking-[0.2em] text-[#6e645b]">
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
          </div>

          {/* Right Column: Arched Editorial Portrait Frame */}
          <div className="order-1 flex flex-col items-center lg:order-2 lg:col-span-5 lg:items-end">
            <div className="relative w-full max-w-[350px] sm:max-w-[420px] lg:max-w-[480px]">
              <div className="relative aspect-[4/5] w-full">
                {/* Offset hairline outline */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-2.5 -right-2.5 left-2.5 top-5 rotate-[2deg] rounded-b-xl rounded-t-full border border-[#8e6e3f]/45"
                />
                {/* Warm bronze arch backdrop */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 top-4 rounded-b-lg rounded-t-full bg-[#8b6940]"
                />
                {heroPrimary ? (
                  <Link
                    href={`/product/${heroPrimary.slug}`}
                    className="group absolute inset-x-2 bottom-0 top-6 flex flex-col justify-end overflow-hidden rounded-b-md rounded-t-full bg-[#fbf9f6]"
                  >
                    <img
                      src={heroPrimary.primaryImage}
                      alt={heroPrimary.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain p-4 transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    />
                  </Link>
                ) : (
                  <div className="absolute inset-x-2 bottom-0 top-6 flex flex-col items-center justify-center rounded-b-md rounded-t-full bg-[#181412] px-6 text-center text-[#fbf9f6]">
                    <p className="text-[10px] font-normal uppercase tracking-[0.28em] text-[#b89a6a]">
                      TRAMÉA
                    </p>
                    <p className="mt-2 font-serif text-3xl font-normal">New Season</p>
                  </div>
                )}
              </div>

              {heroPrimary && (
                <div className="mt-5 flex items-center justify-between gap-4 rounded-lg border border-[#e5ded3] bg-[#fbf9f6] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[9px] font-medium uppercase tracking-[0.2em] text-[#8e6e3f]">
                      Featured · {heroPrimary.categoryName}
                    </p>
                    <Link
                      href={`/product/${heroPrimary.slug}`}
                      className="block truncate font-serif text-base font-normal text-[#161311] hover:text-[#a83823]"
                    >
                      {heroPrimary.title}
                    </Link>
                  </div>
                  <div className="shrink-0 text-right">
                    <Price
                      amount={heroPrimary.basePrice}
                      from={heroPrimary.currency}
                      className="text-xs font-normal tabular-nums text-[#161311]"
                    />
                  </div>
                </div>
              )}

              {heroSecondary.length > 0 && (
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  {heroSecondary.map((item) => (
                    <Link
                      key={item.id}
                      href={`/product/${item.slug}`}
                      className="group flex items-center gap-2.5 rounded-lg border border-[#e5ded3] bg-[#fbf9f6] p-2 transition hover:border-[#8e6e3f]"
                    >
                      <div className="flex h-11 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-white p-0.5">
                        <img
                          src={item.primaryImage}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-xs font-normal text-[#161311] group-hover:text-[#a83823]">
                          {item.title}
                        </p>
                        <Price
                          amount={item.basePrice}
                          from={item.currency}
                          className="text-[10px] font-light tabular-nums text-[#635a52]"
                        />
                      </div>
                    </Link>
                  ))}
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

      {/* 2. ALL PRODUCTS — UNIFIED CATALOG WITH STICKY SIDE FILTER & CATEGORY COUNTS */}
      <HomeCatalogExplorer products={allProducts} categories={categoryOptions} />

      {/* 3. SEASONAL OFFER BANNER (driven by live admin discount codes) */}
      <section className="bg-[#181412] text-[#f7f4ef]">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 px-4 py-20 sm:px-6 lg:flex-row lg:items-center lg:px-10">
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

      {/* 4. CLIENT APPRECIATION & REVIEWS (real approved reviews first; clearly labeled sample stories otherwise) */}
      <section className="border-y border-[#e5ded3] bg-[#f1ede6]">
        <div className="mx-auto max-w-[1400px] px-4 py-20 sm:px-6 lg:px-10">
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
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:px-10">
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

      {/* 6. NEWSLETTER BAND */}
      <section className="bg-[#f7f4ef]">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 px-4 pb-20 sm:px-6 lg:flex-row lg:items-center lg:px-10">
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
    </div>
  );
}
