export type AffinitySignal =
  | "swatch"
  | "card_click"
  | "view"
  | "dwell"
  | "variant_select"
  | "wishlist"
  | "cart_add";

export interface AffinityEntry {
  score: number;
  count: number;
  lastAt: number;
  categorySlug: string;
}

export interface CategoryAffinityEntry {
  score: number;
  count: number;
  lastAt: number;
}

export interface AffinityState {
  version: 1;
  products: Record<string, AffinityEntry>;
  categories: Record<string, CategoryAffinityEntry>;
}

export const AFFINITY_STORAGE_KEY = "tramea_affinity_v1";
const HALF_LIFE_MS = 7 * 24 * 60 * 60 * 1000; // 7-day exponential decay
const MAX_TRACKED_PRODUCTS = 60;
const MAX_TRACKED_CATEGORIES = 12;
const CATEGORY_WEIGHT_RATIO = 0.6;
const CATEGORY_RANK_BOOST = 0.45;
const MIN_ENTRY_DECAYED_SCORE = 0.05;

export const SIGNAL_WEIGHTS: Record<AffinitySignal, number> = {
  swatch: 1.0,
  card_click: 2.5,
  view: 4.0,
  dwell: 2.0,
  variant_select: 1.5,
  wishlist: 6.0,
  cart_add: 9.0,
};

export function createEmptyAffinityState(): AffinityState {
  return { version: 1, products: {}, categories: {} };
}

export function decayValue(score: number, lastAt: number, now = Date.now()): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  const age = Math.max(0, now - lastAt);
  return score * Math.pow(0.5, age / HALF_LIFE_MS);
}

export function recordAffinitySignal(
  prev: AffinityState,
  signal: AffinitySignal,
  item: { id: string; categorySlug: string },
  now = Date.now()
): AffinityState {
  const id = item.id?.trim();
  const categorySlug = item.categorySlug?.trim();
  if (!id || !categorySlug) return prev;

  const weight = SIGNAL_WEIGHTS[signal];
  const products: Record<string, AffinityEntry> = { ...prev.products };
  const categories: Record<string, CategoryAffinityEntry> = { ...prev.categories };

  const existingProd = products[id];
  const decayedProd = existingProd ? decayValue(existingProd.score, existingProd.lastAt, now) : 0;
  products[id] = {
    score: Number((decayedProd + weight).toFixed(3)),
    count: (existingProd?.count ?? 0) + 1,
    lastAt: now,
    categorySlug,
  };

  const existingCat = categories[categorySlug];
  const decayedCat = existingCat ? decayValue(existingCat.score, existingCat.lastAt, now) : 0;
  categories[categorySlug] = {
    score: Number((decayedCat + weight * CATEGORY_WEIGHT_RATIO).toFixed(3)),
    count: (existingCat?.count ?? 0) + 1,
    lastAt: now,
  };

  // Prune stale and overflow entries by decayed score
  const prunedProducts = Object.entries(products)
    .map(([key, entry]) => ({ key, entry, effective: decayValue(entry.score, entry.lastAt, now) }))
    .filter((x) => x.effective >= MIN_ENTRY_DECAYED_SCORE)
    .sort((a, b) => b.effective - a.effective)
    .slice(0, MAX_TRACKED_PRODUCTS);

  const prunedCategories = Object.entries(categories)
    .map(([key, entry]) => ({ key, entry, effective: decayValue(entry.score, entry.lastAt, now) }))
    .filter((x) => x.effective >= MIN_ENTRY_DECAYED_SCORE)
    .sort((a, b) => b.effective - a.effective)
    .slice(0, MAX_TRACKED_CATEGORIES);

  return {
    version: 1,
    products: Object.fromEntries(prunedProducts.map((x) => [x.key, x.entry])),
    categories: Object.fromEntries(prunedCategories.map((x) => [x.key, x.entry])),
  };
}

export function hasAffinitySignals(state: AffinityState, now = Date.now()): boolean {
  return Object.values(state.products).some(
    (entry) => decayValue(entry.score, entry.lastAt, now) >= MIN_ENTRY_DECAYED_SCORE
  );
}

export function getTopAffinityProductIds(
  state: AffinityState,
  limit = 12,
  now = Date.now(),
  excludeIds: string[] = []
): string[] {
  const excluded = new Set(excludeIds);
  return Object.entries(state.products)
    .filter(([id]) => !excluded.has(id))
    .map(([id, entry]) => ({ id, effective: decayValue(entry.score, entry.lastAt, now) }))
    .filter((x) => x.effective >= MIN_ENTRY_DECAYED_SCORE)
    .sort((a, b) => b.effective - a.effective)
    .slice(0, limit)
    .map((x) => x.id);
}

export function getTopAffinityCategories(
  state: AffinityState,
  limit = 4,
  now = Date.now()
): string[] {
  return Object.entries(state.categories)
    .map(([slug, entry]) => ({ slug, effective: decayValue(entry.score, entry.lastAt, now) }))
    .filter((x) => x.effective >= MIN_ENTRY_DECAYED_SCORE)
    .sort((a, b) => b.effective - a.effective)
    .slice(0, limit)
    .map((x) => x.slug);
}

export function rankProductsByAffinity<T extends { id: string; categorySlug: string }>(
  products: T[],
  state: AffinityState,
  options?: { excludeIds?: string[]; boostCategory?: string; now?: number }
): T[] {
  const now = options?.now ?? Date.now();
  const excluded = options?.excludeIds ? new Set(options.excludeIds) : null;
  const filtered = excluded ? products.filter((p) => !excluded.has(p.id)) : products;

  if (!hasAffinitySignals(state, now) && !options?.boostCategory) {
    return filtered;
  }

  return filtered
    .map((product, index) => {
      const prodEntry = state.products[product.id];
      const catEntry = state.categories[product.categorySlug];
      const direct = prodEntry ? decayValue(prodEntry.score, prodEntry.lastAt, now) : 0;
      const catBonus = catEntry ? decayValue(catEntry.score, catEntry.lastAt, now) * CATEGORY_RANK_BOOST : 0;
      const contextBonus = options?.boostCategory && product.categorySlug === options.boostCategory ? 0.5 : 0;
      return {
        product,
        index,
        score: direct + catBonus + contextBonus,
      };
    })
    .sort((a, b) => {
      if (Math.abs(b.score - a.score) > 0.001) return b.score - a.score;
      return a.index - b.index;
    })
    .map((x) => x.product);
}

export function parseAffinityState(raw: string | null): AffinityState {
  if (!raw) return createEmptyAffinityState();
  try {
    const parsed = JSON.parse(raw) as Partial<AffinityState>;
    if (
      parsed &&
      parsed.version === 1 &&
      parsed.products &&
      typeof parsed.products === "object" &&
      parsed.categories &&
      typeof parsed.categories === "object"
    ) {
      return {
        version: 1,
        products: parsed.products,
        categories: parsed.categories,
      };
    }
  } catch {
    // Ignore malformed localStorage payload
  }
  return createEmptyAffinityState();
}

export function loadAffinityState(): AffinityState {
  if (typeof window === "undefined") return createEmptyAffinityState();
  try {
    return parseAffinityState(window.localStorage.getItem(AFFINITY_STORAGE_KEY));
  } catch {
    return createEmptyAffinityState();
  }
}

export function saveAffinityState(state: AffinityState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AFFINITY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or private browsing storage restrictions
  }
}

export function clearStoredAffinityState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AFFINITY_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}
