import { db } from "@tramea/database";

const CORE_CATEGORIES = [
  {
    slug: "jewelry",
    name: "Jewelry",
    description:
      "Architectural earrings, sculptural cuffs, fine chains, and signet rings finished for daily wear.",
    sortOrder: 4,
  },
] as const;

const ensuredStores = new Set<string>();

/**
 * Idempotently ensures newly introduced core categories (currently Jewelry)
 * exist in live databases without overwriting admin edits or re-enabling hidden ones.
 */
export async function ensureCoreCategories(storeId?: string): Promise<void> {
  const cacheKey = storeId ?? "default:tramea";
  if (ensuredStores.has(cacheKey)) return;

  try {
    const resolvedStoreId =
      storeId ??
      (
        await db.store.findUnique({
          where: { slug: "tramea" },
          select: { id: true },
        })
      )?.id;
    if (!resolvedStoreId) return;

    for (const cat of CORE_CATEGORIES) {
      await db.category.upsert({
        where: { storeId_slug: { storeId: resolvedStoreId, slug: cat.slug } },
        update: {},
        create: {
          storeId: resolvedStoreId,
          slug: cat.slug,
          name: cat.name,
          description: cat.description,
          sortOrder: cat.sortOrder,
          isActive: true,
        },
      });
    }

    // Keep Accessories neatly ordered right after Jewelry if it is still at legacy default sortOrder 4
    const jewelry = await db.category.findUnique({
      where: { storeId_slug: { storeId: resolvedStoreId, slug: "jewelry" } },
      select: { sortOrder: true },
    });
    if (jewelry && jewelry.sortOrder === 4) {
      await db.category.updateMany({
        where: { storeId: resolvedStoreId, slug: "accessories", sortOrder: 4 },
        data: { sortOrder: 5 },
      });
    }

    ensuredStores.add(cacheKey);
    ensuredStores.add(resolvedStoreId);
  } catch {
    // Allow retry on the next request after a transient DB issue.
  }
}
