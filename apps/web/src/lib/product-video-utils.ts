export interface ProductVideoItem {
  id: string;
  url: string;
  posterUrl?: string | null;
  title?: string | null;
  source?: "supplier" | "manual";
}

/**
 * Validates and normalizes a video URL to HTTPS (supports protocol-relative // links).
 * Rejects unsafe schemes like javascript:, data:, or malformed strings.
 */
export function normalizeSafeVideoUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = trimmed.startsWith("//")
    ? `https:${trimmed}`
    : /^http:\/\//i.test(trimmed)
    ? trimmed.replace(/^http:\/\//i, "https://")
    : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Extracts validated video objects from a stored SupplierProduct.rawPayload JSON blob.
 */
export function extractVideosFromRawPayload(rawPayload: unknown): ProductVideoItem[] {
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) return [];
  const rawVideos = (rawPayload as { videos?: unknown }).videos;
  if (!Array.isArray(rawVideos)) return [];

  const seen = new Set<string>();
  const out: ProductVideoItem[] = [];
  rawVideos.forEach((v, idx) => {
    if (!v || typeof v !== "object") return;
    const url = normalizeSafeVideoUrl((v as { url?: unknown }).url);
    if (!url || seen.has(url)) return;
    seen.add(url);
    const posterUrl = normalizeSafeVideoUrl((v as { posterUrl?: unknown }).posterUrl);
    out.push({
      id: `sup-vid-${idx}`,
      url,
      posterUrl,
      title: null,
      source: "supplier",
    });
  });
  return out;
}
