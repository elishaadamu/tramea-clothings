import { db } from "@tramea/database";
import { getCouponCategoryScopes } from "./coupon-scopes";
import { sanitizeCustomerDescription, sanitizeCustomerSubtitle } from "./customer-copy";
import { isProductNewArrival } from "./new-arrival";
import {
  buildChatbotSystemPrompt,
  rankRelevantCatalogProducts,
  sanitizeChatbotReply,
  STORE_SUPPORT_EMAIL,
  type ChatbotCatalogEntry,
  type ChatbotKnowledgeSnapshot,
  type ChatbotPromoEntry,
} from "./chatbot-utils";

export {
  buildChatbotSystemPrompt,
  rankRelevantCatalogProducts,
  sanitizeChatbotReply,
  STORE_SUPPORT_EMAIL,
  type ChatbotCatalogEntry,
  type ChatbotKnowledgeSnapshot,
  type ChatbotPromoEntry,
};

const CACHE_TTL_MS = 60_000;
let cachedSnapshot: ChatbotKnowledgeSnapshot | null = null;

export async function getChatbotKnowledgeSnapshot(): Promise<ChatbotKnowledgeSnapshot> {
  const now = Date.now();
  if (cachedSnapshot && now - cachedSnapshot.generatedAt < CACHE_TTL_MS) {
    return cachedSnapshot;
  }

  const nowDate = new Date();
  const [store, categories, rawCoupons, couponScopes, products, approvedReviews] =
    await Promise.all([
      db.store.findUnique({
        where: { slug: "tramea" },
        include: { settings: true },
      }),
      db.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: {
          name: true,
          slug: true,
          _count: { select: { products: { where: { status: "ACTIVE" } } } },
        },
      }),
      db.coupon.findMany({
        where: {
          isActive: true,
          OR: [{ startsAt: null }, { startsAt: { lte: nowDate } }],
          AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: nowDate } }] }],
        },
        orderBy: { updatedAt: "desc" },
        take: 24,
      }),
      getCouponCategoryScopes(),
      db.product.findMany({
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 160,
        select: {
          title: true,
          slug: true,
          subtitle: true,
          description: true,
          basePrice: true,
          compareAtPrice: true,
          createdAt: true,
          category: { select: { name: true, slug: true } },
          variants: {
            where: { isActive: true },
            select: {
              price: true,
              color: true,
              size: true,
              length: true,
              availabilityStatus: true,
            },
          },
          reviews: { where: { status: "APPROVED" }, select: { rating: true } },
          orderItems: {
            where: {
              order: {
                status: { notIn: ["CANCELLED", "REFUNDED", "PENDING_PAYMENT"] },
              },
            },
            select: { quantity: true },
          },
        },
      }),
      db.review.aggregate({
        where: { status: "APPROVED", product: { status: "ACTIVE" } },
        _count: { _all: true },
        _avg: { rating: true },
      }),
    ]);

  const catNameBySlug = new Map(categories.map((c) => [c.slug.toLowerCase(), c.name]));

  const promos: ChatbotPromoEntry[] = rawCoupons
    .filter((c) => c.usageLimit === null || c.usedCount < c.usageLimit)
    .map((c) => {
      const slug = couponScopes[c.code.toUpperCase()] ?? null;
      const benefit =
        c.discountType === "PERCENTAGE"
          ? `${Number(c.discountValue)}% off`
          : `$${Number(c.discountValue).toFixed(0)} off`;
      return {
        code: c.code,
        benefit,
        categorySlug: slug,
        categoryName: slug ? (catNameBySlug.get(slug) ?? slug) : null,
        minOrder: c.minOrderAmount.toString(),
        description: c.description,
        expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
      };
    });

  const catalog: ChatbotCatalogEntry[] = products.map((p) => {
    const prices = p.variants
      .map((v) => Number(v.price.toString()))
      .filter((n) => Number.isFinite(n) && n > 0);
    const baseNum = Number(p.basePrice.toString());
    const minPrice = prices.length > 0 ? Math.min(...prices) : baseNum;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : baseNum;
    const priceLabel =
      maxPrice > minPrice ? `$${minPrice.toFixed(2)}–$${maxPrice.toFixed(2)}` : `$${minPrice.toFixed(2)}`;
    const colors = Array.from(
      new Set(p.variants.map((v) => v.color?.trim()).filter((x): x is string => Boolean(x)))
    );
    const sizes = Array.from(
      new Set(
        p.variants
          .flatMap((v) => [v.size?.trim(), v.length?.trim()])
          .filter((x): x is string => Boolean(x))
      )
    );
    const inStock = p.variants.some((v) => v.availabilityStatus !== "OUT_OF_STOCK");
    const soldCount = p.orderItems.reduce((sum, it) => sum + (it.quantity || 0), 0);
    const reviewCount = p.reviews.length;
    const avgRating =
      reviewCount > 0
        ? Number((p.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
        : 0;
    const rawSummary =
      sanitizeCustomerSubtitle(p.subtitle) ||
      sanitizeCustomerDescription(p.description).slice(0, 120);

    return {
      title: p.title,
      slug: p.slug,
      categoryName: p.category.name,
      categorySlug: p.category.slug,
      priceLabel,
      compareAtPrice: p.compareAtPrice ? p.compareAtPrice.toString() : null,
      colors,
      sizes,
      inStock,
      isNewArrival: isProductNewArrival(p.createdAt),
      soldCount,
      reviewCount,
      avgRating,
      summary: rawSummary.replace(/\s+/g, " ").trim().slice(0, 120),
    };
  });

  const rawSupportEmail = store?.settings?.supportEmail?.trim();
  const supportEmail =
    rawSupportEmail && !rawSupportEmail.endsWith("@tramea.example")
      ? rawSupportEmail
      : STORE_SUPPORT_EMAIL;

  cachedSnapshot = {
    generatedAt: now,
    supportEmail,
    freeShippingThreshold: store?.settings?.freeShippingThreshold.toString() ?? "180.00",
    standardShippingRate: store?.settings?.standardShippingRate.toString() ?? "12.00",
    expressShippingRate: store?.settings?.expressShippingRate.toString() ?? "28.00",
    taxRatePercent: store?.settings?.taxRatePercent.toString() ?? "7.50",
    categories: categories.map((c) => ({
      name: c.name,
      slug: c.slug,
      count: c._count.products,
    })),
    promos,
    catalog,
    realReviewCount: approvedReviews._count._all,
    realAvgRating:
      approvedReviews._avg.rating !== null
        ? approvedReviews._avg.rating.toFixed(1)
        : null,
  };

  return cachedSnapshot;
}
