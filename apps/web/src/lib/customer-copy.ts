const SUPPLIER_LEAK_REGEX = /\b(ali\s*express|aliexpress|dropship(?:ping|per)?|ds\s+bestseller|ds\s+hot\s+feed)\b/i;

const ORIGIN_VALUE_REGEX = /\b(mainland\s+china|cn\s*\(\s*origin\s*\)|china\s*\(\s*origin\s*\)|people'?s\s+republic\s+of\s+china)\b/i;

const INTERNAL_SPEC_KEYS = new Set([
  "source",
  "importsource",
  "supplier",
  "suppliersource",
  "origin",
  "place of origin",
  "country of origin",
  "country/region of manufacture",
  "region of origin",
  "ships from",
  "shipping from",
]);

/**
 * Strips supplier/marketplace references (e.g. AliExpress, internal import notes)
 * and country-of-origin labels (e.g. Origin: Mainland China) from customer-facing copy.
 */
export function sanitizeCustomerSubtitle(subtitle: string | null | undefined): string | null {
  if (!subtitle) return null;
  const trimmed = subtitle.trim();
  if (!trimmed) return null;
  if (SUPPLIER_LEAK_REGEX.test(trimmed)) return null;
  if (ORIGIN_VALUE_REGEX.test(trimmed)) return null;
  if (/^live\s+.*listing/i.test(trimmed)) return null;
  if (/^simulated\s+url\s+preview/i.test(trimmed)) return null;
  return trimmed;
}

export function sanitizeCustomerDescription(description: string | null | undefined): string {
  if (!description) return "";
  const trimmed = description.trim();
  if (!trimmed) return "";
  if (
    /^imported from\s+aliexpress/i.test(trimmed) ||
    /^click\s+(load\s+)?preview/i.test(trimmed) ||
    /^simulated product listing staged/i.test(trimmed)
  ) {
    return "";
  }
  return trimmed
    .replace(/\bimported from\s+ali\s*express[^.]*\.?/gi, "")
    .replace(/\b(ali\s*express|aliexpress)\b/gi, "")
    .replace(/\b(place\s+of\s+origin|country\s+of\s+origin|origin)\s*[:\-]\s*mainland\s+china\.?/gi, "")
    .replace(/\bmainland\s+china\b/gi, "")
    .replace(/\bcn\s*\(\s*origin\s*\)/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function sanitizeCustomerSpecs(
  specs: Record<string, string> | null | undefined
): Record<string, string> {
  if (!specs || typeof specs !== "object") return {};
  const clean: Record<string, string> = {};
  for (const [rawKey, rawVal] of Object.entries(specs)) {
    const k = String(rawKey ?? "").trim();
    const v = String(rawVal ?? "").trim();
    if (!k || !v) continue;
    const keyLower = k.toLowerCase();
    if (INTERNAL_SPEC_KEYS.has(keyLower)) continue;
    if (keyLower.includes("origin")) continue;
    if (SUPPLIER_LEAK_REGEX.test(k) || SUPPLIER_LEAK_REGEX.test(v)) continue;
    if (ORIGIN_VALUE_REGEX.test(v)) continue;
    clean[k] = v;
  }
  return clean;
}
