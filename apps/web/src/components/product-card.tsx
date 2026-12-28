"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Heart, Maximize2, ShoppingBag, Star, Tag } from "lucide-react";
import { useCart } from "./cart-provider";
import { useCurrency } from "./currency-provider";
import { useAffinity } from "./affinity-provider";
import { useStorePromos } from "./promo-context";
import { useWishlist } from "./wishlist-provider";
import { PriceSkeleton } from "./skeleton";
import { isLightSwatch, resolveColorHex } from "@/lib/color-swatches";

export interface ProductCardData {
  id: string;
  slug: string;
  sku: string;
  title: string;
  subtitle?: string | null;
  categoryName: string;
  categorySlug: string;
  basePrice: string;
  maxPrice?: string | null;
  compareAtPrice?: string | null;
  currency: string;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  isFeatured?: boolean;
  createdAt?: string;
  primaryImage: string;
  secondaryImage: string;
  colorImages?: Record<string, string>;
  colors: Array<{ name: string; hex: string }>;
  colorFamilies?: string[];
  sizes?: string[];
  inStock: boolean;
  firstInStockVariantId?: string | null;
  variantCount?: number;
  soldCount?: number;
  reviewCount?: number;
  avgRating?: number;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const { addToCart, showToast } = useCart();
  const { format, formatRange, currency, refreshing } = useCurrency();
  const { track } = useAffinity();
  const { getPromoForCategory } = useStorePromos();
  const featuredPromo = getPromoForCategory(product.categorySlug);

  const priceLabel = formatRange(product.basePrice, product.maxPrice, product.currency);
  const compareLabel = product.compareAtPrice
    ? format(product.compareAtPrice, product.currency)
    : null;
  const priceLoading =
    priceLabel === null || (currency !== product.currency.toUpperCase() && refreshing);

  const { isWishlisted, toggleWishlist: toggleWishlistItem } = useWishlist();
  const saved = isWishlisted(product.id);
  const [adding, setAdding] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [previewColor, setPreviewColor] = useState<string | null>(null);

  const previewImage =
    (previewColor && product.colorImages?.[previewColor.toLowerCase()]) || product.primaryImage;
  const productHref = previewColor
    ? `/product/${product.slug}?color=${encodeURIComponent(previewColor)}`
    : `/product/${product.slug}`;

  // Calculate accurate percentage discount when compareAtPrice > basePrice
  const baseNum = Number(product.basePrice);
  const compareNum = product.compareAtPrice ? Number(product.compareAtPrice) : 0;
  const discountPct =
    Number.isFinite(baseNum) && Number.isFinite(compareNum) && compareNum > baseNum && compareNum > 0
      ? Math.round(((compareNum - baseNum) / compareNum) * 100)
      : 0;

  const soldCount = product.soldCount ?? 0;
  const reviewCount = product.reviewCount ?? 0;
  const avgRating = product.avgRating ?? 0;
  const canQuickAdd =
    product.inStock &&
    Boolean(product.firstInStockVariantId) &&
    (product.variantCount ?? 0) === 1;

  async function toggleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const result = await toggleWishlistItem(product.id);
    if (result === "auth_required") {
      showToast("Sign in to save pieces to your wishlist");
      return;
    }
    if (result === "saved") {
      track("wishlist", { id: product.id, categorySlug: product.categorySlug });
      showToast("Saved to wishlist");
    } else if (result === "removed") {
      showToast("Removed from wishlist");
    } else {
      showToast("Could not update wishlist right now");
    }
  }

  async function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!canQuickAdd || !product.firstInStockVariantId || adding) return;
    setAdding(true);
    try {
      track("cart_add", { id: product.id, categorySlug: product.categorySlug });
      await addToCart(product.firstInStockVariantId, 1);
    } finally {
      setAdding(false);
    }
  }

  async function handleCopyPromo(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!featuredPromo) return;
    try {
      await navigator.clipboard.writeText(featuredPromo.code);
      setCopiedCode(true);
      showToast(`Code ${featuredPromo.code} copied — apply at checkout`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      showToast(`Use code ${featuredPromo.code} at checkout`);
    }
  }

  function handleCardOpen() {
    track("card_click", { id: product.id, categorySlug: product.categorySlug });
  }

  const promoLabel = featuredPromo
    ? featuredPromo.discountType === "PERCENTAGE"
      ? `${Number(featuredPromo.discountValue)}% off · ${featuredPromo.code}`
      : `$${Number(featuredPromo.discountValue).toFixed(0)} off · ${featuredPromo.code}`
    : null;

  return (
    <article className="group flex min-w-0 flex-col">
      {/* Full-bleed rounded image frame (zero side letterbox gaps) */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[#e5ded3] bg-[#f1ede6]">
        <Link
          href={productHref}
          onClick={handleCardOpen}
          className="block h-full w-full"
          aria-label={`View ${product.title}`}
        >
          <img
            src={previewImage}
            alt={product.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.04]"
          />
          {!previewColor && product.secondaryImage !== product.primaryImage && (
            <img
              src={product.secondaryImage}
              alt=""
              aria-hidden="true"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-top opacity-0 transition duration-500 group-hover:opacity-100"
            />
          )}
        </Link>

        {/* Top-left crisp pill badge */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1.5 sm:left-3 sm:top-3">
          {!product.inStock ? (
            <span className="rounded-full bg-[#8b1e24] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-[#fbf9f6]">
              Sold Out
            </span>
          ) : discountPct > 0 ? (
            <span className="rounded-full bg-[#6e542e] px-2.5 py-1 text-[9px] font-medium tracking-[0.06em] text-[#fbf9f6]">
              {discountPct}% Off
            </span>
          ) : product.isNewArrival ? (
            <span className="rounded-full bg-[#161311] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-[#fbf9f6]">
              New
            </span>
          ) : product.isBestseller ? (
            <span className="rounded-full bg-[#6e542e] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-[#fbf9f6]">
              Bestseller
            </span>
          ) : null}
        </div>

        {/* Top-right floating circular action stack (Wishlist, Quick View, Bag) */}
        <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5 sm:right-3 sm:top-3">
          <button
            type="button"
            aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
            aria-pressed={saved}
            onClick={(e) => void toggleWishlist(e)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${
              saved
                ? "border-[#a83823] bg-[#fdf3f0] text-[#a83823] hover:bg-[#a83823] hover:text-[#fbf9f6]"
                : "border-[#e5ded3] bg-[#fbf9f6] text-[#161311] hover:border-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6]"
            }`}
          >
            <Heart
              className="h-3.5 w-3.5"
              strokeWidth={1.6}
              fill={saved ? "currentColor" : "none"}
            />
          </button>

          <Link
            href={productHref}
            onClick={handleCardOpen}
            aria-label={`Quick view ${product.title}`}
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-[#e5ded3] bg-[#fbf9f6] text-[#161311] transition hover:border-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6] sm:inline-flex"
          >
            <Maximize2 className="h-3 w-3" strokeWidth={1.6} />
          </Link>

          {product.inStock &&
            (canQuickAdd ? (
              <button
                type="button"
                disabled={adding}
                aria-label={`Add ${product.title} to bag`}
                onClick={(e) => void handleQuickAdd(e)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#e5ded3] bg-[#fbf9f6] text-[#161311] transition hover:border-[#a83823] hover:bg-[#a83823] hover:text-[#fbf9f6] disabled:opacity-50"
              >
                <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            ) : (
              <Link
                href={productHref}
                onClick={handleCardOpen}
                aria-label={`Select options for ${product.title}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#e5ded3] bg-[#fbf9f6] text-[#161311] transition hover:border-[#a83823] hover:bg-[#a83823] hover:text-[#fbf9f6]"
              >
                <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.6} />
              </Link>
            ))}
        </div>
      </div>

      {/* Structured Editorial Details */}
      <div className="mt-3 flex flex-1 flex-col justify-between gap-1.5 px-0.5">
        <div>
          {/* Category + Real Rating Row */}
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[10px] font-normal uppercase tracking-[0.14em] text-[#786f66]">
              {product.categoryName}
            </p>
            {reviewCount > 0 && (
              <span
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium tabular-nums text-[#161311]"
                aria-label={`${avgRating} out of 5 from ${reviewCount} reviews`}
              >
                <Star className="h-3 w-3 fill-[#d4a017] text-[#d4a017]" strokeWidth={1.2} />
                {avgRating.toFixed(1)}
              </span>
            )}
          </div>

          <Link
            href={productHref}
            onClick={handleCardOpen}
            className="mt-1 line-clamp-2 text-[13px] font-medium leading-snug text-[#161311] transition group-hover:text-[#a83823] sm:text-[14px]"
          >
            {product.title}
          </Link>
        </div>

        {/* Price + Real Sold Count Row */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
            {priceLoading ? (
              <PriceSkeleton widthClass="w-16" />
            ) : (
              <span className="text-[13px] font-medium tabular-nums text-[#161311] sm:text-[14px]">
                {priceLabel}
              </span>
            )}
            {product.compareAtPrice && !priceLoading && compareLabel && (
              <span className="text-[11px] font-light tabular-nums text-[#786f66] line-through">
                {compareLabel}
              </span>
            )}
          </div>

          {soldCount > 0 && (
            <span className="text-[11px] font-light tabular-nums text-[#635a52]">
              {soldCount} sold
            </span>
          )}
        </div>

        {/* Swatches + Active Promo Code Pill Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          {product.colors.length > 0 ? (
            <div className="flex items-center gap-1.5" aria-label="Available colours">
              {product.colors.slice(0, 4).map((c) => {
                const hex = resolveColorHex(c.name, c.hex);
                const light = isLightSwatch(hex);
                const isPreviewed = previewColor === c.name;
                const swatchImg =
                  hex.toUpperCase() === "#635A52"
                    ? product.colorImages?.[c.name.trim().toLowerCase()]
                    : undefined;
                return (
                  <Link
                    key={c.name}
                    href={`/product/${product.slug}?color=${encodeURIComponent(c.name)}`}
                    title={`View in ${c.name}`}
                    aria-label={`View ${product.title} in ${c.name}`}
                    onClick={handleCardOpen}
                    onMouseEnter={() => {
                      setPreviewColor(c.name);
                      track("swatch", { id: product.id, categorySlug: product.categorySlug });
                    }}
                    onMouseLeave={() => setPreviewColor(null)}
                    onFocus={() => {
                      setPreviewColor(c.name);
                      track("swatch", { id: product.id, categorySlug: product.categorySlug });
                    }}
                    onBlur={() => setPreviewColor(null)}
                    className={`h-3.5 w-3.5 overflow-hidden rounded-full border transition ${
                      isPreviewed
                        ? "border-[#161311] ring-1 ring-[#a83823] ring-offset-1"
                        : light
                        ? "border-[#635a52]"
                        : "border-[#b5aa9a]"
                    }`}
                    style={swatchImg ? undefined : { backgroundColor: hex }}
                  >
                    {swatchImg && (
                      <img
                        src={swatchImg}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          ) : (
            <span />
          )}

          {featuredPromo && promoLabel && (
            <button
              type="button"
              onClick={(e) => void handleCopyPromo(e)}
              title={
                featuredPromo.categoryName
                  ? `Copy ${featuredPromo.categoryName} code ${featuredPromo.code}${
                      Number(featuredPromo.minOrderAmount) > 0
                        ? ` (min. $${Number(featuredPromo.minOrderAmount).toFixed(0)} in category)`
                        : ""
                    }`
                  : Number(featuredPromo.minOrderAmount) > 0
                  ? `Copy code ${featuredPromo.code} (min. order $${Number(featuredPromo.minOrderAmount).toFixed(0)})`
                  : `Copy discount code ${featuredPromo.code}`
              }
              className="inline-flex items-center gap-1 rounded-full border border-[#d6c4a4] bg-[#efeae1] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-[#2b241d] transition hover:border-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6]"
            >
              {copiedCode ? (
                <>
                  <Check className="h-2.5 w-2.5" strokeWidth={2} />
                  Copied
                </>
              ) : (
                <>
                  <Tag className="h-2.5 w-2.5" strokeWidth={1.7} />
                  {promoLabel}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
