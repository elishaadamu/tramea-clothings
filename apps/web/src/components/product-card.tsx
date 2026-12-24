"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useCart } from "./cart-provider";
import { useCurrency } from "./currency-provider";
import { useAffinity } from "./affinity-provider";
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
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const { showToast } = useCart();
  const { format, formatRange, currency, refreshing } = useCurrency();
  const { track } = useAffinity();
  const priceLabel = formatRange(product.basePrice, product.maxPrice, product.currency);
  const compareLabel = product.compareAtPrice
    ? format(product.compareAtPrice, product.currency)
    : null;
  const priceLoading =
    priceLabel === null || (currency !== product.currency.toUpperCase() && refreshing);
  const [saved, setSaved] = useState(false);
  const [previewColor, setPreviewColor] = useState<string | null>(null);

  const previewImage =
    (previewColor && product.colorImages?.[previewColor.toLowerCase()]) || product.primaryImage;
  const productHref = previewColor
    ? `/product/${product.slug}?color=${encodeURIComponent(previewColor)}`
    : `/product/${product.slug}`;

  async function toggleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const res = await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id }),
    });
    if (res.status === 401) {
      showToast("Sign in to save pieces to your wishlist");
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { saved: boolean };
      setSaved(data.saved);
      if (data.saved) {
        track("wishlist", { id: product.id, categorySlug: product.categorySlug });
      }
      showToast(data.saved ? "Saved to wishlist" : "Removed from wishlist");
    }
  }

  function handleCardOpen() {
    track("card_click", { id: product.id, categorySlug: product.categorySlug });
  }

  return (
    <article className="group flex min-w-0 flex-col">
      <Link
        href={productHref}
        onClick={handleCardOpen}
        className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden border border-[#ece6dc] bg-white p-2.5"
      >
        <img
          src={previewImage}
          alt={product.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]"
        />
        {!previewColor && product.secondaryImage !== product.primaryImage && (
          <img
            src={product.secondaryImage}
            alt=""
            aria-hidden="true"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full bg-white object-contain p-2.5 opacity-0 transition duration-500 group-hover:opacity-100"
          />
        )}

        {/* Clean minimal editorial badges */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {!product.inStock ? (
            <span className="bg-[#8b1e24] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6]">
              Sold Out
            </span>
          ) : product.compareAtPrice ? (
            <span className="bg-[#a83823] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6]">
              Special Offer
            </span>
          ) : product.isNewArrival ? (
            <span className="bg-[#161311] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6]">
              New
            </span>
          ) : product.isBestseller ? (
            <span className="bg-[#6e542e] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6]">
              Bestseller
            </span>
          ) : null}
        </div>

        <button
          type="button"
          aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
          onClick={(e) => void toggleWishlist(e)}
          className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center bg-[#f7f4ef]/90 text-[#161311] transition hover:bg-[#161311] hover:text-[#f7f4ef] sm:right-3 sm:top-3 sm:h-8 sm:w-8"
        >
          <Heart className="h-3.5 w-3.5" fill={saved ? "#a83823" : "none"} stroke={saved ? "#a83823" : "currentColor"} />
        </button>
      </Link>

      <div className="mt-2.5 flex flex-1 flex-col justify-between sm:mt-3.5">
        <div>
          <p className="truncate text-[9px] font-normal uppercase tracking-[0.16em] text-[#786f66] sm:text-[10px] sm:tracking-[0.18em]">
            {product.categoryName}
          </p>
          <Link
            href={productHref}
            onClick={handleCardOpen}
            className="mt-1 line-clamp-2 text-[12px] font-normal leading-snug text-[#161311] transition group-hover:text-[#a83823] sm:text-[13px]"
          >
            {product.title}
          </Link>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
          <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
            {priceLoading ? (
              <PriceSkeleton widthClass="w-16" />
            ) : (
              <span className="text-[12px] font-normal tabular-nums tracking-wide text-[#161311] sm:text-[13px]">
                {priceLabel}
              </span>
            )}
            {product.compareAtPrice && !priceLoading && compareLabel && (
              <span className="text-[10px] font-light tabular-nums text-[#786f66] line-through sm:text-[11px]">
                {compareLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5" aria-label="Available colours">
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
                  className={`h-3.5 w-3.5 overflow-hidden border transition ${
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
        </div>
      </div>
    </article>
  );
}
