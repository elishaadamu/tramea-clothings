"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { formatMoney } from "@tramea/shared";
import { useCart } from "./cart-provider";

export interface ProductCardData {
  id: string;
  slug: string;
  sku: string;
  title: string;
  subtitle?: string | null;
  categoryName: string;
  categorySlug: string;
  basePrice: string;
  compareAtPrice?: string | null;
  currency: string;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  primaryImage: string;
  secondaryImage: string;
  colors: Array<{ name: string; hex: string }>;
  inStock: boolean;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const { showToast } = useCart();
  const [saved, setSaved] = useState(false);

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
      showToast(data.saved ? "Saved to wishlist" : "Removed from wishlist");
    }
  }

  return (
    <article className="group flex flex-col">
      <Link
        href={`/product/${product.slug}`}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#ede8df] clip-corner-tr"
      >
        <img
          src={product.primaryImage}
          alt={product.title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        {product.secondaryImage !== product.primaryImage && (
          <img
            src={product.secondaryImage}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-500 group-hover:opacity-100"
          />
        )}

        {/* Solid Facet Badges */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {!product.inStock ? (
            <span className="clip-facet-badge bg-[#8b1e24] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef]">
              Sold Out
            </span>
          ) : product.compareAtPrice ? (
            <span className="clip-facet-badge bg-[#a83823] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef]">
              Privilege
            </span>
          ) : product.isNewArrival ? (
            <span className="clip-facet-badge bg-[#161311] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef]">
              New
            </span>
          ) : product.isBestseller ? (
            <span className="clip-facet-badge bg-[#6e542e] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef]">
              Icon
            </span>
          ) : null}
        </div>

        <button
          type="button"
          aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
          onClick={(e) => void toggleWishlist(e)}
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center bg-[#f7f4ef]/90 text-[#161311] transition hover:bg-[#161311] hover:text-[#f7f4ef]"
        >
          <Heart className="h-3.5 w-3.5" fill={saved ? "#a83823" : "none"} stroke={saved ? "#a83823" : "currentColor"} />
        </button>
      </Link>

      <div className="mt-3.5 flex flex-1 flex-col justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#635a52]">
            {product.categoryName}
          </p>
          <Link
            href={`/product/${product.slug}`}
            className="mt-1 block text-sm font-medium leading-snug text-[#161311] transition group-hover:text-[#a83823]"
          >
            {product.title}
          </Link>
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-xs font-semibold tabular-nums text-[#161311]">
              {formatMoney(product.basePrice, product.currency)}
            </span>
            {product.compareAtPrice && (
              <span className="font-mono text-[11px] tabular-nums text-[#635a52] line-through">
                {formatMoney(product.compareAtPrice, product.currency)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5" aria-label="Available colours">
            {product.colors.slice(0, 3).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="h-3 w-3 border border-[#b5aa9a]"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
