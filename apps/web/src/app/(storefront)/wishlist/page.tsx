"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyWishlistArtwork } from "@tramea/ui";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { useWishlist } from "@/components/wishlist-provider";
import { ProductGridSkeleton } from "@/components/skeleton";
import { PersonalizedShelf } from "@/components/personalized-shelf";

export default function WishlistPage() {
  const { isWishlisted, syncIds } = useWishlist();
  const [items, setItems] = useState<ProductCardData[]>([]);
  const [synced, setSynced] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/wishlist", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          setNeedsAuth(true);
          setLoading(false);
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as {
            items?: ProductCardData[];
            productIds?: string[];
          };
          const loaded = Array.isArray(data.items) ? data.items : [];
          setItems(loaded);
          syncIds(Array.isArray(data.productIds) ? data.productIds : loaded.map((p) => p.id));
          setSynced(true);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [syncIds]);

  const visibleItems = synced ? items.filter((it) => isWishlisted(it.id)) : items;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-10 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e5ded3] pb-6">
        <div>
          <p className="text-[11px] font-normal uppercase tracking-[0.22em] text-[#a83823]">
            Saved Pieces
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal text-[#161311]">
            Wishlist
          </h1>
        </div>
        {!loading && !needsAuth && visibleItems.length > 0 && (
          <p className="text-xs font-light tabular-nums text-[#635a52]">
            {visibleItems.length} {visibleItems.length === 1 ? "saved piece" : "saved pieces"}
          </p>
        )}
      </div>

      {loading ? (
        <div className="mt-10">
          <ProductGridSkeleton count={4} />
        </div>
      ) : needsAuth ? (
        <div className="mt-12 flex flex-col items-center border border-[#d6cec2] bg-white py-16 text-center">
          <EmptyWishlistArtwork className="mb-4 h-32 w-32" />
          <h2 className="font-serif text-2xl font-normal text-[#161311]">
            Sign in to view saved pieces
          </h2>
          <p className="mt-2 text-sm font-light text-[#635a52]">
            Your curated wishlist syncs across devices once signed in.
          </p>
          <Link
            href="/login?next=/wishlist"
            className="mt-6 bg-[#161311] px-7 py-3 text-xs font-normal uppercase tracking-[0.18em] text-[#f7f4ef] transition hover:bg-[#a83823]"
          >
            Sign In
          </Link>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="mt-12 flex flex-col items-center border border-[#d6cec2] bg-white py-16 text-center">
          <EmptyWishlistArtwork className="mb-4 h-32 w-32" />
          <h2 className="font-serif text-2xl font-normal text-[#161311]">
            No saved pieces yet
          </h2>
          <p className="mt-2 text-sm font-light text-[#635a52]">
            Tap the heart on any piece to keep it close for later.
          </p>
          <Link
            href="/shop"
            className="mt-6 bg-[#161311] px-7 py-3 text-xs font-normal uppercase tracking-[0.18em] text-[#f7f4ef] transition hover:bg-[#a83823]"
          >
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
          {visibleItems.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      <div className="mt-16">
        <PersonalizedShelf
          eyebrow="Picked For You"
          heading="Based on Your Recent Views"
          excludeIds={visibleItems.map((it) => it.id)}
          limit={4}
          compact
          surfaceClassName="border-t border-[#e5ded3] bg-transparent"
        />
      </div>
    </div>
  );
}
