export type HeroTextTone = "auto" | "light" | "dark";
export type HeroImageAlign = "right" | "center" | "left";
export type HeroImageFit = "contain" | "cover";

export interface HeroBannerConfig {
  enabled: boolean;
  productId: string | null;
  productSlug: string | null;
  productTitle: string | null;
  sourceImageUrl: string | null;
  processedImageDataUrl: string | null;
  hasProcessedImage: boolean;
  bgColor: string;
  textTone: HeroTextTone;
  imageAlign: HeroImageAlign;
  imageFit: HeroImageFit;
  imageScale: number;
  imageOffsetX: number;
  imageOffsetY: number;
  overlayOpacity: number;
  eyebrow: string;
  headlineBefore: string;
  headlineAccent: string;
  headlineAfter: string;
  subheadline: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  updatedAt: string | null;
}

export const HERO_CONFIG_TEMPLATE_KEY = "storefront-hero-config";

export const HERO_BG_PRESETS = [
  { label: "Obsidian", hex: "#161311" },
  { label: "Espresso", hex: "#241f1c" },
  { label: "Alabaster", hex: "#f3efe8" },
  { label: "Limestone", hex: "#e8e1d6" },
  { label: "Sand", hex: "#d6c8b6" },
  { label: "Cinnabar", hex: "#a83823" },
  { label: "Deep Brass", hex: "#5b4628" },
] as const;

export const DEFAULT_HERO_BANNER_CONFIG: HeroBannerConfig = {
  enabled: false,
  productId: null,
  productSlug: null,
  productTitle: null,
  sourceImageUrl: null,
  processedImageDataUrl: null,
  hasProcessedImage: false,
  bgColor: "#161311",
  textTone: "auto",
  imageAlign: "right",
  imageFit: "contain",
  imageScale: 1.0,
  imageOffsetX: 0,
  imageOffsetY: 0,
  overlayOpacity: 0,
  eyebrow: "New Season Edit",
  headlineBefore: "Timeless pieces, composed for",
  headlineAccent: "effortless",
  headlineAfter: "poise.",
  subheadline:
    "Thoughtfully curated women's ready-to-wear, delicate silk intimates, unprocessed virgin human hair, fine jewelry, and finishing accessories.",
  primaryCtaLabel: "Shop Collection",
  primaryCtaHref: "/shop",
  secondaryCtaLabel: "View Featured",
  secondaryCtaHref: "/shop?sort=newest",
  updatedAt: null,
};

export function sanitizeHexColor(raw: unknown, fallback = "#161311"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function isLightHex(hex: string): boolean {
  const clean = sanitizeHexColor(hex, "#161311").slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

export function resolveHeroTextTone(bgColor: string, tone: HeroTextTone): "light" | "dark" {
  if (tone === "light" || tone === "dark") return tone;
  return isLightHex(bgColor) ? "dark" : "light";
}

export function sanitizeHref(raw: unknown, fallback = "/shop"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed.slice(0, 240);
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 400);
  return fallback;
}

export function sanitizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed.slice(0, 500);
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 1000);
  return null;
}

export function isValidProcessedImageDataUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  if (raw.length > 3_500_000) return false;
  return /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw);
}

function clampNumber(raw: unknown, min: number, max: number, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function cleanText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return trimmed.slice(0, maxLen);
}

export function normalizeHeroBannerConfig(
  raw: Record<string, unknown> | null | undefined,
  processedImageDataUrl: string | null = null,
  updatedAt: string | null = null
): HeroBannerConfig {
  const src = raw ?? {};
  const validProcessed = isValidProcessedImageDataUrl(processedImageDataUrl)
    ? processedImageDataUrl
    : null;
  const textTone: HeroTextTone =
    src.textTone === "light" || src.textTone === "dark" || src.textTone === "auto"
      ? src.textTone
      : DEFAULT_HERO_BANNER_CONFIG.textTone;
  const imageAlign: HeroImageAlign =
    src.imageAlign === "left" || src.imageAlign === "center" || src.imageAlign === "right"
      ? src.imageAlign
      : DEFAULT_HERO_BANNER_CONFIG.imageAlign;
  const imageFit: HeroImageFit =
    src.imageFit === "cover" || src.imageFit === "contain"
      ? src.imageFit
      : DEFAULT_HERO_BANNER_CONFIG.imageFit;

  return {
    enabled: Boolean(src.enabled),
    productId: typeof src.productId === "string" && src.productId.trim() ? src.productId.trim() : null,
    productSlug:
      typeof src.productSlug === "string" && src.productSlug.trim() ? src.productSlug.trim() : null,
    productTitle:
      typeof src.productTitle === "string" && src.productTitle.trim()
        ? src.productTitle.trim().slice(0, 180)
        : null,
    sourceImageUrl: sanitizeImageUrl(src.sourceImageUrl),
    processedImageDataUrl: validProcessed,
    hasProcessedImage: Boolean(validProcessed),
    bgColor: sanitizeHexColor(src.bgColor, DEFAULT_HERO_BANNER_CONFIG.bgColor),
    textTone,
    imageAlign,
    imageFit,
    imageScale: clampNumber(src.imageScale, 0.7, 1.5, DEFAULT_HERO_BANNER_CONFIG.imageScale),
    imageOffsetX: clampNumber(src.imageOffsetX, -40, 40, DEFAULT_HERO_BANNER_CONFIG.imageOffsetX),
    imageOffsetY: clampNumber(src.imageOffsetY, -30, 30, DEFAULT_HERO_BANNER_CONFIG.imageOffsetY),
    overlayOpacity: clampNumber(
      src.overlayOpacity,
      0,
      75,
      DEFAULT_HERO_BANNER_CONFIG.overlayOpacity
    ),
    eyebrow: cleanText(src.eyebrow, DEFAULT_HERO_BANNER_CONFIG.eyebrow, 60),
    headlineBefore: cleanText(
      src.headlineBefore,
      DEFAULT_HERO_BANNER_CONFIG.headlineBefore,
      120
    ),
    headlineAccent: cleanText(
      src.headlineAccent,
      DEFAULT_HERO_BANNER_CONFIG.headlineAccent,
      48
    ),
    headlineAfter: cleanText(src.headlineAfter, DEFAULT_HERO_BANNER_CONFIG.headlineAfter, 60),
    subheadline: cleanText(src.subheadline, DEFAULT_HERO_BANNER_CONFIG.subheadline, 280),
    primaryCtaLabel: cleanText(
      src.primaryCtaLabel,
      DEFAULT_HERO_BANNER_CONFIG.primaryCtaLabel,
      40
    ),
    primaryCtaHref: sanitizeHref(src.primaryCtaHref, DEFAULT_HERO_BANNER_CONFIG.primaryCtaHref),
    secondaryCtaLabel:
      typeof src.secondaryCtaLabel === "string"
        ? src.secondaryCtaLabel.trim().slice(0, 40)
        : DEFAULT_HERO_BANNER_CONFIG.secondaryCtaLabel,
    secondaryCtaHref: sanitizeHref(
      src.secondaryCtaHref,
      DEFAULT_HERO_BANNER_CONFIG.secondaryCtaHref
    ),
    updatedAt,
  };
}

export interface MagazineHeadlineParts {
  leftWord: string;
  leftSub: string;
  rightAccent: string;
  rightAfter: string;
}

/**
 * Splits editorial hero headline copy for magazine-cover layered placement:
 * - leftWord: giant serif anchor behind the left edge of the centered model
 * - leftSub: optional subtle connector line beneath leftWord
 * - rightAccent + rightAfter: italic serif phrase crossing in front on the right
 */
export function splitMagazineHeadline(
  before: string,
  accent: string,
  after: string
): MagazineHeadlineParts {
  const cleanBefore = before.trim();
  const words = cleanBefore ? cleanBefore.split(/\s+/) : [];
  const leftWord = words[0] ?? "Discover";
  const leftSub = words.length > 1 ? words.slice(1).join(" ") : "";
  return {
    leftWord,
    leftSub,
    rightAccent: accent.trim(),
    rightAfter: after.trim(),
  };
}
