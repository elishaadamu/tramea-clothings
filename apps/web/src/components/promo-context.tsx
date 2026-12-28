"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { resolvePromoForCategory } from "@/lib/promo-utils";
import type { PublicPromoCode } from "./promo-banner-codes";

interface StorePromosContextValue {
  featuredPromo: PublicPromoCode | null;
  promos: PublicPromoCode[];
  getPromoForCategory: (categorySlug: string) => PublicPromoCode | null;
}

const DEFAULT_VALUE: StorePromosContextValue = {
  featuredPromo: null,
  promos: [],
  getPromoForCategory: () => null,
};

const PromoContext = createContext<StorePromosContextValue>(DEFAULT_VALUE);

export function StorePromoProvider({ children }: { children: React.ReactNode }) {
  const [promos, setPromos] = useState<PublicPromoCode[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/coupons/featured", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { promos: [] }))
      .then((data: { promos?: PublicPromoCode[] }) => {
        if (active && Array.isArray(data.promos)) {
          setPromos(data.promos);
        }
      })
      .catch(() => {
        // Non-fatal; cards simply omit promo code pill if none available
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<StorePromosContextValue>(
    () => ({
      featuredPromo: promos[0] ?? null,
      promos,
      getPromoForCategory: (categorySlug: string) => resolvePromoForCategory(promos, categorySlug),
    }),
    [promos]
  );

  return <PromoContext.Provider value={value}>{children}</PromoContext.Provider>;
}

export function useStorePromos(): StorePromosContextValue {
  return useContext(PromoContext);
}

export function useFeaturedPromo(): PublicPromoCode | null {
  return useContext(PromoContext).featuredPromo;
}
