export interface ColorFamilyDef {
  id: string;
  label: string;
  hex: string;
  keywords: string[];
}

export const COLOR_FAMILY_DEFS: readonly ColorFamilyDef[] = [
  { id: "black", label: "Black", hex: "#161311", keywords: ["black", "noir", "onyx", "jet", "ebony", "1b"] },
  { id: "white", label: "Ivory / White", hex: "#f5f1ea", keywords: ["white", "ivory", "cream", "pearl", "alabaster", "off-white", "snow"] },
  { id: "gold", label: "Gold", hex: "#c8a24d", keywords: ["gold", "18k", "14k", "champagne gold", "brass", "yellow gold"] },
  { id: "silver", label: "Silver / Grey", hex: "#9ca3af", keywords: ["silver", "grey", "gray", "platinum", "charcoal", "steel", "chrome"] },
  { id: "red", label: "Red / Wine", hex: "#9e2a2b", keywords: ["red", "wine", "burgundy", "crimson", "maroon", "ruby", "99j", "scarlet", "terracotta", "rust"] },
  { id: "pink", label: "Pink / Rose", hex: "#d99b9e", keywords: ["pink", "rose", "blush", "coral", "fuchsia", "magenta", "mauve", "peach"] },
  { id: "brown", label: "Brown", hex: "#5c3d2e", keywords: ["brown", "chocolate", "coffee", "chestnut", "mocha", "espresso", "auburn", "ginger", "copper", "caramel", "4#"] },
  { id: "nude", label: "Nude / Beige", hex: "#d5bea2", keywords: ["nude", "beige", "khaki", "tan", "sand", "taupe", "apricot", "champagne", "camel"] },
  { id: "blonde", label: "Blonde", hex: "#d9c28c", keywords: ["blonde", "blond", "613", "honey", "27#"] },
  { id: "blue", label: "Blue / Navy", hex: "#2f4d6d", keywords: ["blue", "navy", "denim", "sky", "cobalt", "teal", "aqua", "royal"] },
  { id: "green", label: "Green", hex: "#4a6349", keywords: ["green", "olive", "sage", "emerald", "mint", "forest", "army"] },
  { id: "purple", label: "Purple", hex: "#6d4c7d", keywords: ["purple", "lavender", "lilac", "plum", "violet"] },
] as const;

export function classifyColorFamily(rawName: string | null | undefined): string | null {
  if (!rawName) return null;
  const lower = rawName.trim().toLowerCase();
  if (!lower) return null;
  for (const family of COLOR_FAMILY_DEFS) {
    if (family.keywords.some((kw) => lower.includes(kw))) {
      return family.id;
    }
  }
  return null;
}

const GARMENT_SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "4XL", "ONE SIZE"];

export function normalizeSizeToken(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;

  const upper = cleaned.toUpperCase();
  if (upper === "FREE" || upper === "FREE SIZE" || upper === "ONE SIZE" || upper === "OS") {
    return "One Size";
  }
  if (/^(XXS|XS|S|M|L|XL|XXL|2XL|3XL|4XL)$/.test(upper)) {
    return upper === "XXL" ? "2XL" : upper;
  }
  // Hair extension / wig lengths like "18 inch", "20in", "24\""
  const inchMatch = cleaned.match(/(\d{1,2})\s*(?:in|inch|inches|")/i);
  if (inchMatch) {
    const val = Number(inchMatch[1]);
    if (val >= 6 && val <= 44) return `${val}"`;
  }
  return null;
}

export function sortSizeTokens(tokens: string[]): string[] {
  return [...tokens].sort((a, b) => {
    const aIsInch = a.endsWith('"');
    const bIsInch = b.endsWith('"');
    if (aIsInch && bIsInch) return parseInt(a, 10) - parseInt(b, 10);
    if (aIsInch !== bIsInch) return aIsInch ? 1 : -1;

    const aIdx = GARMENT_SIZE_ORDER.indexOf(a.toUpperCase());
    const bIdx = GARMENT_SIZE_ORDER.indexOf(b.toUpperCase());
    if (aIdx >= 0 && bIdx >= 0) return aIdx - bIdx;
    if (aIdx >= 0) return -1;
    if (bIdx >= 0) return 1;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

export interface PriceBracketUsd {
  id: string;
  minUsd: number | null;
  maxUsd: number | null;
}

export const PRICE_BRACKETS_USD: readonly PriceBracketUsd[] = [
  { id: "under-25", minUsd: null, maxUsd: 25 },
  { id: "25-50", minUsd: 25, maxUsd: 50 },
  { id: "50-100", minUsd: 50, maxUsd: 100 },
  { id: "100-plus", minUsd: 100, maxUsd: null },
] as const;

export function matchesPriceRange(
  priceUsd: number,
  minUsd: number | null,
  maxUsd: number | null
): boolean {
  if (!Number.isFinite(priceUsd)) return false;
  if (minUsd !== null && Number.isFinite(minUsd) && priceUsd < minUsd) return false;
  if (maxUsd !== null && Number.isFinite(maxUsd) && priceUsd > maxUsd) return false;
  return true;
}
