import { db } from "@tramea/database";
import { resolveColorHex } from "./color-swatches";
import { ensureCoreCategories } from "./core-categories";
import {
  sanitizeCustomerDescription,
  sanitizeCustomerSpecs,
  sanitizeCustomerSubtitle,
} from "./customer-copy";
import { classifyColorFamily, normalizeSizeToken, sortSizeTokens } from "./filter-utils";
import { getNewArrivalCutoff, isProductNewArrival } from "./new-arrival";

export async function getStorefrontCategories() {
  await ensureCoreCategories();
  const categories = await db.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: { where: { status: "ACTIVE" } } } },
      products: {
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  });

  return categories.map(({ products, ...cat }) => {
    const liveProductImg = products[0]?.images[0]?.url ?? null;
    const isMockLocalAsset = Boolean(cat.imageUrl && cat.imageUrl.startsWith("/images/cat-"));
    return {
      ...cat,
      // Prefer real active product photography over seeded `/images/cat-*.jpg` mockup assets
      displayImageUrl: liveProductImg ?? (isMockLocalAsset ? null : cat.imageUrl),
    };
  });
}

export async function getApprovedStorefrontReviews(limit = 6) {
  return db.review.findMany({
    where: {
      status: "APPROVED",
      product: { status: "ACTIVE" },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      product: {
        select: {
          title: true,
          slug: true,
          images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  });
}

export async function getStoreSettings() {
  const store = await db.store.findUnique({
    where: { slug: "tramea" },
    include: { settings: true },
  });
  return store?.settings ?? null;
}

export interface ProductFilterParams {
  categorySlug?: string;
  query?: string;
  sort?: string;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  isFeatured?: boolean;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export async function getAllStorefrontProducts() {
  const result = await queryStorefrontProducts({ page: 1, pageSize: 240, sort: "newest" });
  return result.items;
}

export const PRODUCT_CARD_INCLUDE = {
  category: true,
  images: { orderBy: { sortOrder: "asc" as const }, select: { url: true, variantColor: true } },
  variants: {
    where: { isActive: true },
    orderBy: { price: "asc" as const },
    include: { inventory: true },
  },
  reviews: { where: { status: "APPROVED" as const }, select: { rating: true } },
  orderItems: {
    where: {
      order: { status: { notIn: ["CANCELLED", "REFUNDED", "PENDING_PAYMENT"] as ("CANCELLED" | "REFUNDED" | "PENDING_PAYMENT")[] } },
    },
    select: { quantity: true },
  },
};

type ProductCardSource = {
  id: string;
  slug: string;
  sku: string;
  title: string;
  subtitle: string | null;
  basePrice: { toString(): string };
  compareAtPrice: { toString(): string } | null;
  baseCurrency: string;
  isNewArrival: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  createdAt: Date;
  category: { name: string; slug: string };
  images: Array<{ url: string; variantColor: string | null }>;
  variants: Array<{
    id?: string;
    price: { toString(): string };
    color: string | null;
    colorHex: string | null;
    size?: string | null;
    length?: string | null;
    availabilityStatus: string;
  }>;
  reviews: Array<{ rating: number }>;
  orderItems?: Array<{ quantity: number }>;
};

export function mapProductToCard(p: ProductCardSource) {
  const avgRating =
    p.reviews.length > 0
      ? p.reviews.reduce((sum, r) => sum + r.rating, 0) / p.reviews.length
      : 0;
  const soldCount = (p.orderItems ?? []).reduce((sum, it) => sum + (it.quantity || 0), 0);
  const firstInStockVariant = p.variants.find((v) => v.availabilityStatus !== "OUT_OF_STOCK");
  const variantPrices = p.variants
    .map((v) => Number(v.price.toString()))
    .filter((n) => Number.isFinite(n) && n > 0);
  const baseNum = Number(p.basePrice.toString());
  const minPriceVal = variantPrices.length > 0 ? Math.min(...variantPrices) : baseNum;
  const maxPriceVal = variantPrices.length > 0 ? Math.max(...variantPrices) : baseNum;
  return {
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    title: p.title,
    subtitle: sanitizeCustomerSubtitle(p.subtitle),
    categoryName: p.category.name,
    categorySlug: p.category.slug,
    basePrice: minPriceVal.toFixed(2),
    maxPrice: maxPriceVal > minPriceVal ? maxPriceVal.toFixed(2) : null,
    compareAtPrice: p.compareAtPrice?.toString() ?? null,
    currency: p.baseCurrency,
    isNewArrival: isProductNewArrival(p.createdAt),
    isBestseller: p.isBestseller,
    isFeatured: p.isFeatured,
    createdAt: p.createdAt.toISOString(),
    primaryImage: p.images[0]?.url ?? "/images/cat-clothing.jpg",
    secondaryImage: p.images[1]?.url ?? p.images[0]?.url ?? "/images/cat-clothing.jpg",
    colorImages: Object.fromEntries(
      p.images
        .filter((img) => img.variantColor)
        .map((img) => [img.variantColor!.toLowerCase(), img.url])
    ),
    colors: Array.from(
      new Map(
        p.variants
          .filter((v) => v.color)
          .map((v) => [v.color!, { name: v.color!, hex: resolveColorHex(v.color, v.colorHex) }])
      ).values()
    ).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })),
    colorFamilies: Array.from(
      new Set(
        p.variants
          .map((v) => classifyColorFamily(v.color))
          .filter((fam): fam is string => Boolean(fam))
      )
    ),
    sizes: sortSizeTokens(
      Array.from(
        new Set(
          p.variants
            .flatMap((v) => [normalizeSizeToken(v.size), normalizeSizeToken(v.length)])
            .filter((tok): tok is string => Boolean(tok))
        )
      )
    ),
    inStock: Boolean(firstInStockVariant),
    firstInStockVariantId: firstInStockVariant?.id ?? null,
    variantCount: p.variants.length,
    soldCount,
    reviewCount: p.reviews.length,
    avgRating: Number(avgRating.toFixed(1)),
  };
}

export async function queryStorefrontProducts(params: ProductFilterParams = {}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(240, Math.max(1, params.pageSize ?? 12));

  const where: Record<string, unknown> = { status: "ACTIVE" };
  if (params.categorySlug) where.category = { slug: params.categorySlug };
  if (params.isNewArrival) where.createdAt = { gte: getNewArrivalCutoff() };
  if (params.isBestseller) where.isBestseller = true;
  if (params.isFeatured) where.isFeatured = true;
  if (params.query?.trim()) {
    const q = params.query.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { subtitle: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { category: { name: { contains: q, mode: "insensitive" } } },
    ];
  }
  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    const priceCond: Record<string, number> = {};
    if (params.minPrice !== undefined && !Number.isNaN(params.minPrice)) priceCond.gte = params.minPrice;
    if (params.maxPrice !== undefined && !Number.isNaN(params.maxPrice)) priceCond.lte = params.maxPrice;
    where.basePrice = priceCond;
  }
  if (params.inStockOnly) {
    where.variants = { some: { isActive: true, availabilityStatus: { not: "OUT_OF_STOCK" } } };
  }

  let orderBy: Record<string, string> = { createdAt: "desc" };
  switch (params.sort) {
    case "price-asc":
      orderBy = { basePrice: "asc" };
      break;
    case "price-desc":
      orderBy = { basePrice: "desc" };
      break;
    case "title-asc":
      orderBy = { title: "asc" };
      break;
    case "bestseller":
      orderBy = { isBestseller: "desc" };
      break;
    default:
      orderBy = { createdAt: "desc" };
  }

  const [total, items] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: PRODUCT_CARD_INCLUDE,
    }),
  ]);

  return {
    items: items.map(mapProductToCard),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getProductBySlug(slug: string) {
  const product = await db.product.findUnique({
    where: { slug },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: {
        where: { isActive: true },
        orderBy: [{ color: "asc" }, { price: "asc" }],
        include: { inventory: true },
      },
      reviews: {
        where: { status: "APPROVED" },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!product) return null;
  return {
    ...product,
    subtitle: sanitizeCustomerSubtitle(product.subtitle),
    description: sanitizeCustomerDescription(product.description),
    specifications: sanitizeCustomerSpecs(product.specifications as Record<string, string>),
  };
}
