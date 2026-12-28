"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authClient } from "@/lib/auth-client";

export type WishlistToggleResult = "saved" | "removed" | "auth_required" | "error";

interface WishlistContextValue {
  productIds: string[];
  count: number;
  hydrated: boolean;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string, variantId?: string) => Promise<WishlistToggleResult>;
  syncIds: (ids: string[]) => void;
}

const WishlistContext = createContext<WishlistContextValue>({
  productIds: [],
  count: 0,
  hydrated: false,
  isWishlisted: () => false,
  toggleWishlist: async () => "error",
  syncIds: () => {},
});

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user?.id ?? null;

  const [idSet, setIdSet] = useState<Set<string>>(() => new Set());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (isPending) return;
    if (!userId) {
      setIdSet(new Set());
      setHydrated(true);
      return;
    }

    let cancelled = false;
    fetch("/api/wishlist?idsOnly=1", { cache: "no-store" })
      .then((res) => {
        if (res.status === 401) return { productIds: [] as string[] };
        if (!res.ok) return null;
        return res.json() as Promise<{ productIds?: string[] }>;
      })
      .then((data) => {
        if (cancelled || !data) return;
        setIdSet(new Set(Array.isArray(data.productIds) ? data.productIds : []));
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, isPending]);

  const syncIds = useCallback((ids: string[]) => {
    setIdSet(new Set(ids));
    setHydrated(true);
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => idSet.has(productId),
    [idSet]
  );

  const toggleWishlist = useCallback(
    async (productId: string, variantId?: string): Promise<WishlistToggleResult> => {
      const wasSaved = idSet.has(productId);
      // Optimistically update every icon on the page immediately
      setIdSet((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.delete(productId);
        else next.add(productId);
        return next;
      });

      try {
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, variantId }),
        });
        if (res.status === 401) {
          // Roll back optimistic toggle
          setIdSet((prev) => {
            const next = new Set(prev);
            if (wasSaved) next.add(productId);
            else next.delete(productId);
            return next;
          });
          return "auth_required";
        }
        if (!res.ok) {
          setIdSet((prev) => {
            const next = new Set(prev);
            if (wasSaved) next.add(productId);
            else next.delete(productId);
            return next;
          });
          return "error";
        }
        const data = (await res.json()) as { saved: boolean };
        setIdSet((prev) => {
          const next = new Set(prev);
          if (data.saved) next.add(productId);
          else next.delete(productId);
          return next;
        });
        return data.saved ? "saved" : "removed";
      } catch {
        setIdSet((prev) => {
          const next = new Set(prev);
          if (wasSaved) next.add(productId);
          else next.delete(productId);
          return next;
        });
        return "error";
      }
    },
    [idSet]
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      productIds: Array.from(idSet),
      count: idSet.size,
      hydrated,
      isWishlisted,
      toggleWishlist,
      syncIds,
    }),
    [idSet, hydrated, isWishlisted, toggleWishlist, syncIds]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  return useContext(WishlistContext);
}
