export interface ScopedPromoCandidate {
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minOrderAmount: string;
  expiresAt: string | null;
  categorySlug?: string | null;
  categoryName?: string | null;
}

/**
 * Pure helper: picks the best promo code for a specific product category.
 * Category-specific codes take priority over storewide codes.
 * Never returns a code restricted to a different category.
 */
export function resolvePromoForCategory<T extends { categorySlug?: string | null }>(
  promos: T[],
  categorySlug: string
): T | null {
  const target = categorySlug.trim().toLowerCase();
  if (target) {
    const exact = promos.find(
      (p) => p.categorySlug && p.categorySlug.trim().toLowerCase() === target
    );
    if (exact) return exact;
  }
  return promos.find((p) => !p.categorySlug) ?? null;
}
