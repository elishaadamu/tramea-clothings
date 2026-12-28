"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { PublicPromoCode } from "./promo-banner-codes";

const PromoContext = createContext<PublicPromoCode | null>(null);

export function StorePromoProvider({ children }: { children: React.ReactNode }) {
  const [featuredPromo, setFeaturedPromo] = useState<PublicPromoCode | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/coupons/featured", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { promos: [] }))
      .then((data: { promos?: PublicPromoCode[] }) => {
        if (active && Array.isArray(data.promos) && data.promos.length > 0) {
          setFeaturedPromo(data.promos[0]!);
        }
      })
      .catch(() => {
        // Non-fatal; cards simply omit promo code pill if none available
      });
    return () => {
      active = false;
    };
  }, []);

  return <PromoContext.Provider value={featuredPromo}>{children}</PromoContext.Provider>;
}

export function useFeaturedPromo(): PublicPromoCode | null {
  return useContext(PromoContext);
}
