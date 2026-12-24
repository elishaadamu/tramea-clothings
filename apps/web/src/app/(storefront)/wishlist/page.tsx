"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyWishlistArtwork } from "@tramea/ui";
import { useCart } from "@/components/cart-provider";
import { useCurrency } from "@/components/currency-provider";
import { PriceSkeleton, ProductGridSkeleton } from "@/components/skeleton";
import { PersonalizedShelf } from "@/components/personalized-shelf";

interface WishItem {
  id: string;
  productId: string;
  slug: string;
  title: string;
  categoryName: string;
  basePrice: string;
  imageUrl: string;
  firstVariantId: string | null;
}

export default function WishlistPage() {
  const { addToCart } = useCart();
  const { format, currency, refreshing } = useCurrency();
  const [items, setItems] = useState<WishItem[]>([]);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch("/api/wishlist", { cache: "no-store" });
    if (res.status === 401) {
      setNeedsAuth(true);
      setLoading(false);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { items: WishItem[] };
      setItems(data.items);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function remove(productId: string) {
    await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-14 lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">Saved Pieces</p>
      <h1 className="mt-2 font-serif text-4xl font-medium">Wishlist</h1>

      {loading ? (
        <div className="mt-10">
          <ProductGridSkeleton count={4} />
        </div>
      ) : needsAuth ? (
        <div className="mt-12 flex flex-col items-center border border-[#d6cec2] bg-white py-16 text-center">
          <EmptyWishlistArtwork className="mb-4 h-32 w-32" />
          <h2 className="font-serif text-2xl font-medium">Sign in to view saved pieces</h2>
          <p className="mt-2 text-sm text-[#635a52]">Your curated wishlist syncs across devices once signed in.</p>
          <Link href="/login?next=/wishlist" className="mt-6 bg-[#161311] px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef]">
            Sign In
          </Link>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-12 flex flex-col items-center border border-[#d6cec2] bg-white py-16 text-center">
          <EmptyWishlistArtwork className="mb-4 h-32 w-32" />
          <h2 className="font-serif text-2xl font-medium">No saved pieces yet</h2>
          <Link href="/shop" className="mt-6 bg-[#161311] px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef]">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((it) => (
            <div key={it.id} className="border border-[#d6cec2] bg-white">
              <Link href={`/product/${it.slug}`} className="block aspect-[3/4] overflow-hidden bg-[#ede8df]">
                <img src={it.imageUrl} alt={it.title} className="h-full w-full object-cover" />
              </Link>
              <div className="p-4">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#635a52]">{it.categoryName}</p>
                <Link href={`/product/${it.slug}`} className="mt-1 block text-sm font-medium">{it.title}</Link>
                {(() => {
                  const formatted = format(it.basePrice, "USD");
                  if (formatted === null || (currency !== "USD" && refreshing)) {
                    return <div className="mt-1"><PriceSkeleton widthClass="w-16" /></div>;
                  }
                  return <p className="mt-1 text-xs font-normal tabular-nums">{formatted}</p>;
                })()}
                <div className="mt-3 flex gap-2">
                  {it.firstVariantId && (
                    <button
                      type="button"
                      onClick={() => void addToCart(it.firstVariantId!, 1)}
                      className="flex-1 bg-[#161311] py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef] hover:bg-[#a83823]"
                    >
                      Add to Bag
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void remove(it.productId)}
                    className="border border-[#d6cec2] px-3 py-2 text-[10px] uppercase text-[#635a52] hover:text-[#8b1e24]"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-14">
        <PersonalizedShelf
          eyebrow="Picked For You"
          heading="Based on Your Recent Views"
          excludeIds={items.map((it) => it.productId)}
          limit={4}
          compact
          surfaceClassName="border-t border-[#e5ded3] bg-transparent"
        />
      </div>
    </div>
  );
}
