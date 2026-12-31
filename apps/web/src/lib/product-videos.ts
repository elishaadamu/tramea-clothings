import { db, type Prisma } from "@tramea/database";
import { getDefaultStore } from "./audit";
import {
  extractVideosFromRawPayload,
  normalizeSafeVideoUrl,
  type ProductVideoItem,
} from "./product-video-utils";

export {
  extractVideosFromRawPayload,
  normalizeSafeVideoUrl,
  type ProductVideoItem,
};

export const PRODUCT_VIDEOS_TEMPLATE_KEY = "product-videos";

function parseStoredVideos(metadata: unknown): ProductVideoItem[] | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const raw = (metadata as { videos?: unknown }).videos;
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const out: ProductVideoItem[] = [];
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== "object") return;
    const rec = entry as {
      id?: unknown;
      url?: unknown;
      posterUrl?: unknown;
      title?: unknown;
      source?: unknown;
    };
    const url = normalizeSafeVideoUrl(rec.url);
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({
      id: typeof rec.id === "string" && rec.id.trim() ? rec.id : `vid-${idx}`,
      url,
      posterUrl: normalizeSafeVideoUrl(rec.posterUrl),
      title: typeof rec.title === "string" && rec.title.trim() ? rec.title.trim() : null,
      source: rec.source === "supplier" ? "supplier" : "manual",
    });
  });
  return out;
}

/**
 * Returns authoritative videos for a single product.
 * Explicit admin record (even empty []) wins; otherwise falls back to SupplierProduct.rawPayload.videos.
 */
export async function getProductVideos(productId: string): Promise<ProductVideoItem[]> {
  try {
    const store = await getDefaultStore();
    const [override, supplierProd] = await Promise.all([
      db.notification.findFirst({
        where: {
          storeId: store.id,
          templateKey: PRODUCT_VIDEOS_TEMPLATE_KEY,
          recipient: productId,
        },
        orderBy: { createdAt: "desc" },
        select: { metadata: true },
      }),
      db.supplierProduct.findFirst({
        where: { importedProductId: productId },
        orderBy: { updatedAt: "desc" },
        select: { rawPayload: true },
      }),
    ]);

    const parsedOverride = parseStoredVideos(override?.metadata);
    if (parsedOverride !== null) return parsedOverride;
    return extractVideosFromRawPayload(supplierProd?.rawPayload);
  } catch {
    return [];
  }
}

/**
 * Bulk map for `/api/admin/products` GET — 2 fast queries total regardless of catalog size.
 */
export async function getAllProductVideosMap(): Promise<Record<string, ProductVideoItem[]>> {
  try {
    const store = await getDefaultStore();
    const [overrides, supplierProds] = await Promise.all([
      db.notification.findMany({
        where: {
          storeId: store.id,
          templateKey: PRODUCT_VIDEOS_TEMPLATE_KEY,
        },
        orderBy: { createdAt: "desc" },
        select: { recipient: true, metadata: true },
      }),
      db.supplierProduct.findMany({
        where: { importedProductId: { not: null } },
        select: { importedProductId: true, rawPayload: true },
      }),
    ]);

    const out: Record<string, ProductVideoItem[]> = {};
    for (const sp of supplierProds) {
      if (!sp.importedProductId) continue;
      const vids = extractVideosFromRawPayload(sp.rawPayload);
      if (vids.length > 0) {
        out[sp.importedProductId] = vids;
      }
    }
    const seenOverride = new Set<string>();
    for (const ov of overrides) {
      if (seenOverride.has(ov.recipient)) continue;
      seenOverride.add(ov.recipient);
      const parsed = parseStoredVideos(ov.metadata);
      if (parsed !== null) {
        out[ov.recipient] = parsed;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export async function saveProductVideos(
  productId: string,
  videos: ProductVideoItem[]
): Promise<ProductVideoItem[]> {
  const seen = new Set<string>();
  const clean: ProductVideoItem[] = [];
  videos.forEach((v, idx) => {
    const url = normalizeSafeVideoUrl(v.url);
    if (!url || seen.has(url)) return;
    seen.add(url);
    clean.push({
      id: v.id?.trim() || `vid-${Date.now().toString(36)}-${idx}`,
      url,
      posterUrl: normalizeSafeVideoUrl(v.posterUrl),
      title: v.title?.trim() || null,
      source: v.source === "supplier" ? "supplier" : "manual",
    });
  });

  const store = await getDefaultStore();
  const existing = await db.notification.findFirst({
    where: {
      storeId: store.id,
      templateKey: PRODUCT_VIDEOS_TEMPLATE_KEY,
      recipient: productId,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  const metadata: Prisma.InputJsonValue = {
    videos: clean.map((v) => ({
      id: v.id,
      url: v.url,
      posterUrl: v.posterUrl ?? null,
      title: v.title ?? null,
      source: v.source ?? "manual",
    })),
    updatedAt: new Date().toISOString(),
  };

  if (existing) {
    await db.notification.update({
      where: { id: existing.id },
      data: { metadata, sentAt: new Date(), status: "ACTIVE" },
    });
  } else {
    await db.notification.create({
      data: {
        storeId: store.id,
        recipient: productId,
        channel: "PRODUCT_VIDEO",
        templateKey: PRODUCT_VIDEOS_TEMPLATE_KEY,
        subject: "Product Videos",
        status: "ACTIVE",
        metadata,
        sentAt: new Date(),
      },
    });
  }

  return clean;
}
