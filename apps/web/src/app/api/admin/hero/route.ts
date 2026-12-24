import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import {
  DEFAULT_HERO_BANNER_CONFIG,
  HERO_CONFIG_TEMPLATE_KEY,
  isValidProcessedImageDataUrl,
  normalizeHeroBannerConfig,
} from "@/lib/hero-banner";
import { getHeroBannerConfig } from "@/lib/hero-banner-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi("products:read");
    const config = await getHeroBannerConfig({ includeImageData: true });
    return NextResponse.json({ config });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to load hero configuration" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await requireAdminApi("products:write");
    const body = (await req.json()) as Record<string, unknown>;
    const store = await getDefaultStore();

    const incomingProcessed =
      body.processedImageDataUrl === null
        ? null
        : isValidProcessedImageDataUrl(body.processedImageDataUrl)
        ? body.processedImageDataUrl
        : undefined;

    if (
      body.processedImageDataUrl !== undefined &&
      body.processedImageDataUrl !== null &&
      incomingProcessed === undefined
    ) {
      return NextResponse.json(
        { error: "Processed hero image must be a valid PNG or WebP image under ~2.5 MB." },
        { status: 422 }
      );
    }

    const existing = await db.notification.findFirst({
      where: { storeId: store.id, templateKey: HERO_CONFIG_TEMPLATE_KEY },
      orderBy: { createdAt: "desc" },
      select: { id: true, htmlPreview: true },
    });

    const finalProcessed =
      incomingProcessed !== undefined ? incomingProcessed : (existing?.htmlPreview ?? null);

    const normalized = normalizeHeroBannerConfig(body, finalProcessed);
    if (normalized.enabled && !normalized.sourceImageUrl && !normalized.processedImageDataUrl) {
      return NextResponse.json(
        { error: "Select a product image before enabling the custom hero banner." },
        { status: 422 }
      );
    }

    const now = new Date();
    const metadata = {
      enabled: normalized.enabled,
      productId: normalized.productId,
      productSlug: normalized.productSlug,
      productTitle: normalized.productTitle,
      sourceImageUrl: normalized.sourceImageUrl,
      hasProcessedImage: Boolean(finalProcessed),
      bgColor: normalized.bgColor,
      textTone: normalized.textTone,
      imageAlign: normalized.imageAlign,
      imageFit: normalized.imageFit,
      imageScale: normalized.imageScale,
      imageOffsetX: normalized.imageOffsetX,
      imageOffsetY: normalized.imageOffsetY,
      overlayOpacity: normalized.overlayOpacity,
      eyebrow: normalized.eyebrow,
      headlineBefore: normalized.headlineBefore,
      headlineAccent: normalized.headlineAccent,
      headlineAfter: normalized.headlineAfter,
      subheadline: normalized.subheadline,
      primaryCtaLabel: normalized.primaryCtaLabel,
      primaryCtaHref: normalized.primaryCtaHref,
      secondaryCtaLabel: normalized.secondaryCtaLabel,
      secondaryCtaHref: normalized.secondaryCtaHref,
    };

    const data = {
      channel: "SYSTEM",
      recipient: "Storefront",
      subject: normalized.enabled
        ? `Hero Banner — ${normalized.productTitle ?? "Active"}`
        : "Hero Banner (Disabled)",
      templateKey: HERO_CONFIG_TEMPLATE_KEY,
      status: normalized.enabled ? "ACTIVE" : "DISABLED",
      htmlPreview: finalProcessed,
      metadata,
      sentAt: now,
    };

    if (existing) {
      await db.notification.update({
        where: { id: existing.id },
        data,
      });
    } else {
      await db.notification.create({
        data: { storeId: store.id, ...data },
      });
    }

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "HERO_BANNER_UPDATED",
      entityType: "StorefrontHero",
      after: {
        enabled: normalized.enabled,
        productId: normalized.productId,
        bgColor: normalized.bgColor,
        hasProcessedImage: Boolean(finalProcessed),
      },
    });

    return NextResponse.json({
      config: {
        ...normalized,
        updatedAt: now.getTime().toString(36),
      },
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save hero configuration" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const session = await requireAdminApi("products:write");
    const store = await getDefaultStore();
    await db.notification.updateMany({
      where: { storeId: store.id, templateKey: HERO_CONFIG_TEMPLATE_KEY },
      data: {
        status: "DISABLED",
        subject: "Hero Banner (Disabled)",
        sentAt: new Date(),
      },
    });

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "HERO_BANNER_DISABLED",
      entityType: "StorefrontHero",
    });

    return NextResponse.json({ config: DEFAULT_HERO_BANNER_CONFIG });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to disable hero banner" }, { status: 500 });
  }
}
