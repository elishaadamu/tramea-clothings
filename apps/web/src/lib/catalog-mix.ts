/**
 * Round-robin interleaves products across categories while preserving each
 * category's internal order (e.g., newest first or affinity-ranked first).
 *
 * Ensures that even if one category was bulk-imported most recently, every
 * category with active products appears within the first page (20 items).
 */
export function interleaveProductsByCategory<T extends { id: string; categorySlug: string }>(
  products: T[],
  categoryOrder?: string[]
): T[] {
  if (products.length <= 1) return products;

  const buckets = new Map<string, T[]>();
  const discoveredOrder: string[] = [];

  for (const product of products) {
    const slug = product.categorySlug;
    let bucket = buckets.get(slug);
    if (!bucket) {
      bucket = [];
      buckets.set(slug, bucket);
      discoveredOrder.push(slug);
    }
    bucket.push(product);
  }

  if (buckets.size <= 1) return products;

  const orderedSlugs: string[] = [];
  const seenSlugs = new Set<string>();

  if (categoryOrder) {
    for (const slug of categoryOrder) {
      if (buckets.has(slug) && !seenSlugs.has(slug)) {
        orderedSlugs.push(slug);
        seenSlugs.add(slug);
      }
    }
  }
  for (const slug of discoveredOrder) {
    if (!seenSlugs.has(slug)) {
      orderedSlugs.push(slug);
      seenSlugs.add(slug);
    }
  }

  const result: T[] = [];
  let round = 0;
  let added = true;

  while (added) {
    added = false;
    for (const slug of orderedSlugs) {
      const bucket = buckets.get(slug);
      if (bucket && round < bucket.length) {
        result.push(bucket[round]!);
        added = true;
      }
    }
    round++;
  }

  return result;
}
