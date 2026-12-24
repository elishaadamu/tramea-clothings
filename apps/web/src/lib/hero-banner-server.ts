import { db } from "@tramea/database";
import { getDefaultStore } from "./audit";
import {
  DEFAULT_HERO_BANNER_CONFIG,
  HERO_CONFIG_TEMPLATE_KEY,
  normalizeHeroBannerConfig,
  type HeroBannerConfig,
} from "./hero-banner";

export async function getHeroBannerConfig(options?: {
  includeImageData?: boolean;
}): Promise<HeroBannerConfig> {
  try {
    const store = await getDefaultStore();
    const rec = await db.notification.findFirst({
      where: {
        storeId: store.id,
        templateKey: HERO_CONFIG_TEMPLATE_KEY,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        metadata: true,
        htmlPreview: options?.includeImageData !== false,
        createdAt: true,
        sentAt: true,
      },
    });
    if (!rec) return DEFAULT_HERO_BANNER_CONFIG;
    const rawMeta = (rec.metadata ?? {}) as Record<string, unknown>;
    const updatedStamp = (rec.sentAt ?? rec.createdAt).getTime().toString(36);
    const cfg = normalizeHeroBannerConfig(
      { ...rawMeta, enabled: rec.status === "ACTIVE" && Boolean(rawMeta.enabled) },
      options?.includeImageData !== false ? (rec.htmlPreview ?? null) : null,
      updatedStamp
    );
    if (options?.includeImageData === false) {
      cfg.hasProcessedImage = Boolean(rawMeta.hasProcessedImage);
    }
    return cfg;
  } catch {
    return DEFAULT_HERO_BANNER_CONFIG;
  }
}

export async function getHeroBannerImageData(): Promise<{
  dataUrl: string | null;
  updatedAt: string | null;
}> {
  const store = await getDefaultStore();
  const rec = await db.notification.findFirst({
    where: {
      storeId: store.id,
      templateKey: HERO_CONFIG_TEMPLATE_KEY,
    },
    orderBy: { createdAt: "desc" },
    select: {
      htmlPreview: true,
      sentAt: true,
      createdAt: true,
    },
  });
  if (!rec?.htmlPreview) return { dataUrl: null, updatedAt: null };
  return {
    dataUrl: rec.htmlPreview,
    updatedAt: (rec.sentAt ?? rec.createdAt).getTime().toString(36),
  };
}
