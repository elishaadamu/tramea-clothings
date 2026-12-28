import { db } from "@tramea/database";
import { getDefaultStore } from "./audit";

export { resolvePromoForCategory, type ScopedPromoCandidate } from "./promo-utils";

export const COUPON_SCOPES_TEMPLATE_KEY = "coupon-category-scopes";

export type CouponCategoryScopes = Record<string, string>; // UPPER_CODE -> categorySlug

export async function getCouponCategoryScopes(): Promise<CouponCategoryScopes> {
  try {
    const store = await getDefaultStore();
    const rec = await db.notification.findFirst({
      where: {
        storeId: store.id,
        templateKey: COUPON_SCOPES_TEMPLATE_KEY,
      },
      orderBy: { createdAt: "desc" },
      select: { metadata: true },
    });
    const raw = rec?.metadata;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: CouponCategoryScopes = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim()) {
        out[k.trim().toUpperCase()] = v.trim().toLowerCase();
      }
    }
    return out;
  } catch {
    return {};
  }
}

async function persistScopes(scopes: CouponCategoryScopes): Promise<void> {
  const store = await getDefaultStore();
  const existing = await db.notification.findFirst({
    where: {
      storeId: store.id,
      templateKey: COUPON_SCOPES_TEMPLATE_KEY,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (existing) {
    await db.notification.update({
      where: { id: existing.id },
      data: { metadata: scopes, sentAt: new Date() },
    });
  } else {
    await db.notification.create({
      data: {
        storeId: store.id,
        recipient: "system",
        channel: "EMAIL",
        templateKey: COUPON_SCOPES_TEMPLATE_KEY,
        subject: "Coupon Category Scopes",
        status: "ACTIVE",
        metadata: scopes,
        sentAt: new Date(),
      },
    });
  }
}

export async function setCouponCategoryScope(
  code: string,
  categorySlug: string | null | undefined,
  previousCode?: string
): Promise<void> {
  const current = await getCouponCategoryScopes();
  if (previousCode && previousCode.toUpperCase() !== code.toUpperCase()) {
    delete current[previousCode.toUpperCase()];
  }
  const cleanCode = code.trim().toUpperCase();
  const cleanSlug = categorySlug?.trim().toLowerCase() ?? "";
  if (cleanSlug) {
    current[cleanCode] = cleanSlug;
  } else {
    delete current[cleanCode];
  }
  await persistScopes(current);
}

export async function deleteCouponCategoryScope(code: string): Promise<void> {
  const current = await getCouponCategoryScopes();
  const cleanCode = code.trim().toUpperCase();
  if (cleanCode in current) {
    delete current[cleanCode];
    await persistScopes(current);
  }
}
