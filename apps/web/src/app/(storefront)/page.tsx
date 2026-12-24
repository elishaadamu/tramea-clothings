import React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Globe, RotateCcw, ShieldCheck, Star, Truck } from "lucide-react";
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
import { resolveHeroTextTone, splitMagazineHeadline } from "@/lib/hero-banner";
import { getHeroBannerConfig } from "@/lib/hero-banner-server";
import { isLightSwatch, resolveColorHex } from "@/lib/color-swatches";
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
  const customHeroBg = customHeroImgUrl ? heroConfig.bgColor : "#181412";
  const customHeroLightText = customHeroImgUrl
    ? resolveHeroTextTone(heroConfig.bgColor, heroConfig.textTone) === "light"
    : true;
  const heroIsCover = customHeroImgUrl ? heroConfig.imageFit === "cover" : false;
  const heroHeadline = splitMagazineHeadline(
    customHeroImgUrl ? heroConfig.headlineBefore : "Timeless pieces, composed for",
    customHeroImgUrl ? heroConfig.headlineAccent : "effortless",
    customHeroImgUrl ? heroConfig.headlineAfter : "poise."
  );
  const heroEyebrow = customHeroImgUrl ? heroConfig.eyebrow : "New Season Edit";
  const heroSub = customHeroImgUrl
    ? heroConfig.subheadline
    : "Thoughtfully curated ready-to-wear, silk intimates, virgin hair, fine jewelry, and finishing accessories.";
  const heroPrimaryHref = customHeroImgUrl ? heroConfig.primaryCtaHref : "/shop";
  const heroPrimaryLabel = customHeroImgUrl
    ? heroConfig.primaryCtaLabel || "Shop Collection"
    : "Shop Collection";
  const heroMiniPiece = heroSecondary[0] ?? heroPrimary;
  const heroMiniHref = heroMiniPiece
    ? `/product/${heroMiniPiece.slug}`
    : customHeroImgUrl
    ? heroConfig.secondaryCtaHref
    : "/shop";
  const heroMiniLabel =
    customHeroImgUrl && heroConfig.secondaryCtaLabel
      ? heroConfig.secondaryCtaLabel
      : "View Piece";

  // Pick up to 3 distinct-category thumbnails for the honest live catalog cluster
  const clusterThumbs: Array<{ id: string; url: string; title: string }> = [];
  const seenClusterCats = new Set<string>();
  for (const p of allProducts) {
    if (seenClusterCats.has(p.categorySlug)) continue;
    seenClusterCats.add(p.categorySlug);
    clusterThumbs.push({ id: p.id, url: p.primaryImage, title: p.title });
    if (clusterThumbs.length >= 3) break;
  }

  const centerVisualSrc = customHeroImgUrl ?? heroPrimary?.primaryImage ?? null;
  const centerVisualAlt = customHeroImgUrl
    ? heroConfig.productTitle ?? heroEyebrow
    : heroPrimary?.title ?? "TRAMÉA Editorial";
  const centerVisualIsCutout = Boolean(customHeroImgUrl && !heroIsCover);
  // Transparency-only alpha mask (requested by user) so the cutout's bottom edge melts softly into any hero bgColor
  const heroBottomFadeMask: React.CSSProperties = {
    WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 66%, transparent 100%)",
    maskImage: "linear-gradient(to bottom, #000 0%, #000 66%, transparent 100%)",
  };

  return (
    <div>
      {/* 1. HERO SECTION — Magazine-Cover Centerpiece Structure (solid brand palette, zero gradients) */}
      <section
        className="relative overflow-x-clip border-b border-[#2e2925]"
        style={{ backgroundColor: customHeroBg }}
      >
        <div className="relative mx-auto max-w-[1400px] px-4 pt-8 sm:px-6 sm:pt-10 lg:h-[620px] lg:px-10 lg:pt-0 xl:h-[660px]">
          {/* ================= DESKTOP LAYERED MAGAZINE COMPOSITION ================= */}
          <div className="relative hidden h-full w-full lg:block">
            {/* Layer 0: Giant Display Word spanning left-to-center BEHIND the model */}
            <div className="pointer-events-none absolute left-0 top-7 z-0 max-w-[68%] xl:top-8">
              {heroEyebrow && (
                <div className="mb-2 flex items-center gap-3">
                  <span
                    className={`h-px w-8 ${customHeroLightText ? "bg-[#d6c4a4]" : "bg-[#8e6e3f]"}`}
                    aria-hidden="true"
                  />
                  <p
                    className={`text-[10px] font-medium uppercase tracking-[0.28em] ${
                      customHeroLightText ? "text-[#d6c4a4]" : "text-[#8e6e3f]"
                    }`}
                  >
                    {heroEyebrow}
                  </p>
                </div>
              )}
              <h1
                className={`whitespace-nowrap font-serif text-[7.75rem] font-normal leading-[0.82] tracking-[-0.03em] xl:text-[9.5rem] ${
                  customHeroLightText ? "text-[#ede2ce]" : "text-[#161311]"
                }`}
              >
                {heroHeadline.leftWord}
                <span className="sr-only">
                  {" "}
                  {heroHeadline.leftSub} {heroHeadline.rightAccent} {heroHeadline.rightAfter}
                </span>
              </h1>
              {heroHeadline.leftSub && (
                <p
                  aria-hidden="true"
                  className={`mt-2.5 text-[11px] font-light uppercase tracking-[0.24em] ${
                    customHeroLightText ? "text-[#c7b9a4]" : "text-[#635a52]"
                  }`}
                >
                  {heroHeadline.leftSub}
                </p>
              )}
            </div>

            {/* Layer 1: Dominant Centerpiece Model / Portrait grounded flush bottom with soft alpha fade */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-center">
              {centerVisualSrc ? (
                centerVisualIsCutout ? (
                  <div className="flex items-end justify-center" style={heroBottomFadeMask}>
                    <img
                      src={centerVisualSrc}
                      alt={centerVisualAlt}
                      referrerPolicy="no-referrer"
                      className="block h-[575px] w-auto max-w-none object-contain object-bottom xl:h-[635px]"
                      style={{
                        transform: `translate(${heroConfig.imageOffsetX}%, ${heroConfig.imageOffsetY}%) scale(${heroConfig.imageScale})`,
                        transformOrigin: "center bottom",
                      }}
                    />
                  </div>
                ) : (
                  <div
                    className="h-[530px] w-full max-w-[390px] overflow-hidden rounded-t-full border border-[#3b332c] bg-[#fbf9f6] xl:h-[585px]"
                    style={heroBottomFadeMask}
                  >
                    <img
                      src={centerVisualSrc}
                      alt={centerVisualAlt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                      style={
                        customHeroImgUrl
                          ? {
                              transform: `translate(${heroConfig.imageOffsetX}%, ${heroConfig.imageOffsetY}%) scale(${heroConfig.imageScale})`,
                              transformOrigin: "center center",
                            }
                          : undefined
                      }
                    />
                  </div>
                )
              ) : (
                <div className="flex h-[510px] w-full max-w-[370px] items-center justify-center rounded-t-full border border-[#3b332c] bg-[#241f1c] text-center">
                  <p className="font-serif text-3xl text-[#e8d9bf]">TRAMÉA</p>
                </div>
              )}
            </div>

            {/* Layer 2 (Middle-Left): Honest Live Catalog / Verified Review Cluster */}
            {allProducts.length > 0 && (
              <div className="absolute left-0 top-[210px] z-20 flex items-center gap-3 xl:top-[235px]">
                <div className="flex -space-x-2.5">
                  {clusterThumbs.map((t) => (
                    <div
                      key={t.id}
                      className={`h-9 w-9 overflow-hidden rounded-full border-2 bg-white ${
                        customHeroLightText ? "border-[#181412]" : "border-[#f3efe8]"
                      }`}
                    >
                      <img
                        src={t.url}
                        alt={t.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  ))}
                </div>
                <div className="leading-tight">
                  <p
                    className={`text-sm font-medium tabular-nums ${
                      customHeroLightText ? "text-[#ede2ce]" : "text-[#161311]"
                    }`}
                  >
                    {hasRealReviews
                      ? `${reviews.length} Verified`
                      : `${allProducts.length}+ Pieces`}
                  </p>
                  <p
                    className={`text-[11px] font-light ${
                      customHeroLightText ? "text-[#c7b9a4]" : "text-[#635a52]"
                    }`}
                  >
                    {hasRealReviews ? "Client reviews" : "Curated & ready to ship"}
                  </p>
                </div>
              </div>
            )}

            {/* Layer 3 (Bottom-Left): Floating Featured Product Card overlapping across bottom edge */}
            {heroPrimary && (
              <Link
                href={`/product/${heroPrimary.slug}`}
                className={`group absolute -bottom-14 left-0 z-30 block w-[262px] rounded-2xl border p-3.5 shadow-[0_20px_48px_-22px_rgba(16,13,11,0.52)] transition-transform duration-300 hover:-translate-y-1 xl:w-[280px] ${
                  customHeroLightText
                    ? "border-[#3a312b] bg-[#241f1c] text-[#fbf9f6]"
                    : "border-[#dfd7cb] bg-[#fbf9f6] text-[#161311]"
                }`}
              >
                <div className="mb-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[9px] uppercase tracking-[0.18em] text-[#d6c4a4]">
                      {heroPrimary.categoryName}
                    </p>
                    <p className="mt-0.5 line-clamp-2 font-serif text-[18px] font-normal leading-tight group-hover:text-[#e7a592]">
                      {heroPrimary.title}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {heroPrimary.colors.length > 0 && (
                      <div className="mb-1 flex justify-end gap-1">
                        {heroPrimary.colors.slice(0, 3).map((c) => {
                          const hex = resolveColorHex(c.name, c.hex);
                          return (
                            <span
                              key={c.name}
                              className={`h-2.5 w-2.5 rounded-full border ${
                                isLightSwatch(hex) ? "border-[#635a52]" : "border-white/45"
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          );
                        })}
                      </div>
                    )}
                    <Price
                      amount={heroPrimary.basePrice}
                      from={heroPrimary.currency}
                      className={`text-xs font-medium tabular-nums ${
                        customHeroLightText ? "text-[#ede2ce]" : "text-[#161311]"
                      }`}
                    />
                  </div>
                </div>

                <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-2 xl:h-48">
                  <img
                    src={heroPrimary.primaryImage}
                    alt={heroPrimary.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <span className="absolute bottom-2 left-2 rounded-full bg-[#fbf9f6] px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.16em] text-[#161311] ring-1 ring-[#e5ded3]">
                    {heroPrimary.isNewArrival ? "New" : "Featured"}
                  </span>
                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-[#161311] px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#fbf9f6]">
                    View <ArrowUpRight className="h-2.5 w-2.5" strokeWidth={1.6} />
                  </span>
                </div>
              </Link>
            )}

            {/* Layer 2 (Top-Right): Real Mini Piece Card + optional active promo chip */}
            <div className="absolute right-0 top-8 z-20 flex flex-col items-end gap-3 xl:top-9">
              {heroMiniPiece && (
                <Link
                  href={heroMiniHref}
                  className={`group flex w-[136px] flex-col rounded-2xl border p-2 transition hover:-translate-y-0.5 xl:w-[152px] ${
                    customHeroLightText
                      ? "border-[#3a312b] bg-[#241f1c] text-[#fbf9f6] hover:border-[#8e6e3f]"
                      : "border-[#dfd7cb] bg-[#fbf9f6] text-[#161311] hover:border-[#161311]"
                  }`}
                >
                  <div className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 xl:h-32">
                    <img
                      src={heroMiniPiece.primaryImage}
                      alt={heroMiniPiece.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute bottom-1.5 right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#161311] text-[#fbf9f6]">
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </span>
                  </div>
                  <div className="mt-2 px-1 text-left">
                    <p
                      className={`text-[9px] font-medium uppercase tracking-[0.18em] ${
                        customHeroLightText ? "text-[#d6c4a4]" : "text-[#8e6e3f]"
                      }`}
                    >
                      {heroMiniLabel}
                    </p>
                    <p className="mt-0.5 truncate font-serif text-xs font-normal">
                      {heroMiniPiece.title}
                    </p>
                    <Price
                      amount={heroMiniPiece.basePrice}
                      from={heroMiniPiece.currency}
                      className={`text-[10px] font-light tabular-nums ${
                        customHeroLightText ? "text-[#c7b9a4]" : "text-[#635a52]"
                      }`}
                    />
                  </div>
                </Link>
              )}

              {activePromos.length > 0 && (
                <Link
                  href="#collection"
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] transition ${
                    customHeroLightText
                      ? "border-[#8e6e3f]/70 bg-[#241f1c] text-[#e8d9bf] hover:border-[#e7a592]"
                      : "border-[#8e6e3f] bg-[#fbf9f6] text-[#161311]"
                  }`}
                >
                  <span>
                    Code {activePromos[0]!.code} ·{" "}
                    {activePromos[0]!.discountType === "PERCENTAGE"
                      ? `${Number(activePromos[0]!.discountValue)}% off`
                      : `$${Number(activePromos[0]!.discountValue).toFixed(0)} off`}
                  </span>
                </Link>
              )}
            </div>

            {/* Layer 2 (Mid-Right): Layered Italic Display Phrase crossing beside the model */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-[44%] z-20 max-w-[440px] text-right xl:top-[43%] xl:max-w-[540px]"
            >
              <p
                className={`font-serif text-[4rem] font-normal italic leading-[0.9] tracking-[-0.025em] xl:text-[5.5rem] ${
                  customHeroLightText ? "text-[#e7a592]" : "text-[#a83823]"
                }`}
              >
                {heroHeadline.rightAccent}
                {heroHeadline.rightAfter && (
                  <>
                    {" "}
                    <span
                      className={`not-italic ${
                        customHeroLightText ? "text-[#ede2ce]" : "text-[#161311]"
                      }`}
                    >
                      {heroHeadline.rightAfter}
                    </span>
                  </>
                )}
              </p>
            </div>

            {/* Layer 2 (Bottom-Right): Iconic Circular Terracotta CTA + Subheadline + Trust Strip */}
            <div className="absolute bottom-8 right-0 z-20 flex max-w-[350px] flex-col items-start gap-3.5 text-left xl:bottom-9 xl:max-w-[375px]">
              <div className="flex items-center gap-4">
                <Link
                  href={heroPrimaryHref}
                  aria-label={heroPrimaryLabel}
                  className="group inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#a83823] text-[#fbf9f6] transition duration-300 hover:bg-[#8c2d1b]"
                >
                  <ArrowRight
                    className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-0.5"
                    strokeWidth={1.6}
                  />
                </Link>
                <div>
                  <p
                    className={`text-[12px] font-light leading-[1.6] ${
                      customHeroLightText ? "text-[#e4ddd2]" : "text-[#4f4740]"
                    }`}
                  >
                    {heroSub}
                  </p>
                  <Link
                    href={heroPrimaryHref}
                    className={`mt-1 inline-block text-[10px] font-medium uppercase tracking-[0.2em] underline underline-offset-4 transition ${
                      customHeroLightText
                        ? "text-[#d6c4a4] hover:text-[#fbf9f6]"
                        : "text-[#8e6e3f] hover:text-[#161311]"
                    }`}
                  >
                    {heroPrimaryLabel}
                  </Link>
                </div>
              </div>

              <div
                className={`flex flex-wrap items-center gap-x-5 gap-y-1 text-[10px] font-normal uppercase tracking-[0.18em] ${
                  customHeroLightText ? "text-[#c7b9a4]" : "text-[#635a52]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 text-[#b89a6a]" strokeWidth={1.3} />
                  Tracked Worldwide
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#b89a6a]" strokeWidth={1.3} />
                  14-Day Returns
                </span>
              </div>
            </div>
          </div>

          {/* ================= MOBILE & TABLET CLEAN EDITORIAL STACK ================= */}
          <div className="flex flex-col items-center pb-8 text-center lg:hidden">
            {heroEyebrow && (
              <p
                className={`mb-2 text-[10px] font-medium uppercase tracking-[0.26em] ${
                  customHeroLightText ? "text-[#d6c4a4]" : "text-[#8e6e3f]"
                }`}
              >
                {heroEyebrow}
              </p>
            )}

            <p
              aria-hidden="true"
              className={`font-serif text-[3.35rem] font-normal leading-[0.86] tracking-[-0.025em] sm:text-[4.75rem] ${
                customHeroLightText ? "text-[#ede2ce]" : "text-[#161311]"
              }`}
            >
              {heroHeadline.leftWord}
            </p>
            {heroHeadline.leftSub && (
              <p
                aria-hidden="true"
                className={`mt-2 text-[10px] font-light uppercase tracking-[0.22em] ${
                  customHeroLightText ? "text-[#c7b9a4]" : "text-[#635a52]"
                }`}
              >
                {heroHeadline.leftSub}
              </p>
            )}

            {centerVisualSrc && (
              <div className="relative z-10 -mt-3 flex w-full justify-center" style={heroBottomFadeMask}>
                {centerVisualIsCutout ? (
                  <img
                    src={centerVisualSrc}
                    alt={centerVisualAlt}
                    referrerPolicy="no-referrer"
                    className="block h-[330px] w-auto max-w-full object-contain object-bottom sm:h-[420px]"
                    style={{
                      transform: `translate(${heroConfig.imageOffsetX}%, ${heroConfig.imageOffsetY}%) scale(${heroConfig.imageScale})`,
                      transformOrigin: "center bottom",
                    }}
                  />
                ) : (
                  <div className="mt-4 aspect-[3/4] w-full max-w-[280px] overflow-hidden rounded-t-full border border-[#3b332c] bg-[#fbf9f6] sm:max-w-[330px]">
                    <img
                      src={centerVisualSrc}
                      alt={centerVisualAlt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                )}
              </div>
            )}

            <p
              aria-hidden="true"
              className={`relative z-20 -mt-4 font-serif text-[2.45rem] font-normal italic leading-[0.95] sm:text-[3.25rem] ${
                customHeroLightText ? "text-[#e7a592]" : "text-[#a83823]"
              }`}
            >
              {heroHeadline.rightAccent}
              {heroHeadline.rightAfter && (
                <>
                  {" "}
                  <span
                    className={`not-italic ${
                      customHeroLightText ? "text-[#ede2ce]" : "text-[#161311]"
                    }`}
                  >
                    {heroHeadline.rightAfter}
                  </span>
                </>
              )}
            </p>

            <p
              className={`mt-3 max-w-md text-[13px] font-light leading-[1.65] ${
                customHeroLightText ? "text-[#e4ddd2]" : "text-[#4f4740]"
              }`}
            >
              {heroSub}
            </p>

            <div className="mt-5 flex items-center justify-center gap-3">
              <Link
                href={heroPrimaryHref}
                className="group inline-flex items-center gap-2.5 rounded-full bg-[#a83823] px-6 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6] hover:bg-[#8c2d1b]"
              >
                {heroPrimaryLabel}
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
              </Link>
              {heroMiniPiece && (
                <Link
                  href={heroMiniHref}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-5 py-3 text-[11px] font-medium uppercase tracking-[0.16em] ${
                    customHeroLightText
                      ? "border-[#f7f4ef]/40 text-[#fbf9f6]"
                      : "border-[#161311]/40 text-[#161311]"
                  }`}
                >
                  {heroMiniLabel}
                </Link>
              )}
            </div>

            {heroPrimary && (
              <Link
                href={`/product/${heroPrimary.slug}`}
                className={`mt-6 flex w-full max-w-sm items-center gap-3 rounded-2xl border p-3 text-left ${
                  customHeroLightText
                    ? "border-[#3a312b] bg-[#241f1c] text-[#fbf9f6]"
                    : "border-[#dfd7cb] bg-[#fbf9f6] text-[#161311]"
                }`}
              >
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
                  <img
                    src={heroPrimary.primaryImage}
                    alt={heroPrimary.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] uppercase tracking-[0.18em] text-[#d6c4a4]">
                    {heroPrimary.isNewArrival ? "New Arrival" : "Featured"}
                  </p>
                  <p className="truncate font-serif text-base font-normal">
                    {heroPrimary.title}
                  </p>
                  <Price
                    amount={heroPrimary.basePrice}
                    from={heroPrimary.currency}
                    className="text-xs font-light tabular-nums opacity-85"
                  />
                </div>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Category Quick-Links + Whisper-thin Editorial Ticker alongside overlapping hero card */}
      <div className="border-b border-[#e5ded3] bg-[#f7f4ef]">
        {categoryOptions.length > 0 && (
          <div className="mx-auto hidden max-w-[1400px] items-center justify-between gap-4 px-4 py-6 sm:px-6 lg:flex lg:px-10 lg:pl-[330px] xl:pl-[350px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[10px] font-medium uppercase tracking-[0.22em] text-[#8e6e3f]">
                Explore
              </span>
              {categoryOptions.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/category/${cat.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd7cb] bg-white px-3.5 py-1.5 text-[11px] font-normal text-[#161311] transition hover:border-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6]"
                >
                  <span>{cat.name}</span>
                  <span className="tabular-nums text-[10px] text-[#786f66]">
                    ({cat.count})
                  </span>
                </Link>
              ))}
            </div>
            <Link
              href="/shop"
              className="shrink-0 text-[10px] font-medium uppercase tracking-[0.2em] text-[#a83823] underline underline-offset-4 hover:text-[#161311]"
            >
              View All ({allProducts.length})
            </Link>
          </div>
        )}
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
      </div>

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
