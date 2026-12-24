import crypto from "node:crypto";
import { db } from "@tramea/database";
import {
  getEmailAdapter,
  renderNewProductsDigestEmail,
  renderNewsletterWelcomeEmail,
  renderUnsubscribeLinkEmail,
} from "@tramea/notifications";

function getAppUrl(): string {
  return (
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

function signEmail(email: string): string {
  const secret = process.env.BETTER_AUTH_SECRET ?? "tramea-newsletter-unsub-salt";
  return crypto
    .createHmac("sha256", secret)
    .update(`unsub:${email.toLowerCase()}`)
    .digest("hex")
    .slice(0, 32);
}

export function buildUnsubscribeUrl(email: string): string {
  const normalized = email.trim().toLowerCase();
  const sig = signEmail(normalized);
  return `${getAppUrl()}/api/newsletter/unsubscribe?email=${encodeURIComponent(
    normalized
  )}&sig=${encodeURIComponent(sig)}`;
}

export function verifyUnsubscribeSignature(email: string, sig: string): boolean {
  if (!email || !sig) return false;
  const expected = signEmail(email.trim().toLowerCase());
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function sendNewsletterWelcomeEmail(rawEmail: string): Promise<{
  status: "SENT" | "LOGGED_SANDBOX" | "FAILED";
}> {
  const email = rawEmail.trim().toLowerCase();
  const appUrl = getAppUrl();
  const rendered = renderNewsletterWelcomeEmail({
    unsubscribeUrl: buildUnsubscribeUrl(email),
    shopUrl: `${appUrl}/shop`,
    appUrl,
  });
  const result = await getEmailAdapter().send({
    to: email,
    subject: rendered.subject,
    html: rendered.html,
    templateKey: "newsletter-welcome",
  });

  try {
    const store = await db.store.findUnique({ where: { slug: "tramea" }, select: { id: true } });
    if (store) {
      await db.notification.create({
        data: {
          storeId: store.id,
          channel: "EMAIL",
          recipient: email,
          templateKey: "newsletter-welcome",
          subject: rendered.subject,
          status:
            result.status === "SENT"
              ? "SENT"
              : result.status === "FAILED"
              ? "FAILED"
              : "LOGGED_SANDBOX",
          metadata: {
            provider: result.provider,
            messageId: result.messageId,
            error: result.error ?? null,
          },
          sentAt: result.status === "SENT" ? new Date() : null,
        },
      });
    }
  } catch {
    // Non-fatal logging failure
  }

  return { status: result.status };
}

export async function sendUnsubscribeLinkEmail(rawEmail: string): Promise<{
  status: "SENT" | "LOGGED_SANDBOX" | "FAILED" | "NOT_SUBSCRIBED";
}> {
  const email = rawEmail.trim().toLowerCase();
  const existing = await db.newsletterSubscriber.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!existing) return { status: "NOT_SUBSCRIBED" };

  const appUrl = getAppUrl();
  const rendered = renderUnsubscribeLinkEmail({
    unsubscribeUrl: buildUnsubscribeUrl(email),
    appUrl,
  });
  const result = await getEmailAdapter().send({
    to: email,
    subject: rendered.subject,
    html: rendered.html,
    templateKey: "newsletter-unsubscribe-request",
  });
  return { status: result.status };
}

const DIGEST_BATCH_SIZE = 10;
const DIGEST_FEATURED_COUNT = 3;
const DIGEST_QUEUE_TEMPLATE_KEY = "new-product-digest-queue";
const DIGEST_SENT_TEMPLATE_KEY = "new-product-digest";
const LEGACY_SINGLE_TEMPLATE_KEY = "new-product-alert";

function readMetadataProductIds(metadata: unknown): string[] {
  if (!metadata || typeof metadata !== "object") return [];
  const obj = metadata as { productIds?: unknown; productId?: unknown };
  if (Array.isArray(obj.productIds)) {
    return obj.productIds.filter((v): v is string => typeof v === "string" && v.length > 0);
  }
  if (typeof obj.productId === "string" && obj.productId.length > 0) {
    return [obj.productId];
  }
  return [];
}

async function dispatchDigestBatch(storeId: string, claimRowId: string, batchIds: string[]): Promise<{
  notified: number;
  skipped: boolean;
}> {
  try {
    const activeProducts = await db.product.findMany({
      where: {
        storeId,
        id: { in: batchIds },
        status: "ACTIVE",
      },
      select: {
        id: true,
        slug: true,
        title: true,
        basePrice: true,
        baseCurrency: true,
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        variants: { where: { isActive: true }, select: { price: true } },
      },
    });

    if (activeProducts.length === 0) {
      await db.notification.deleteMany({ where: { id: claimRowId } });
      return { notified: 0, skipped: true };
    }

    const ranked = activeProducts
      .map((p) => {
        const variantPrices = p.variants
          .map((v) => Number(v.price))
          .filter((n) => Number.isFinite(n) && n > 0);
        const lowestPrice =
          variantPrices.length > 0 ? Math.min(...variantPrices) : Number(p.basePrice);
        return {
          product: p,
          lowestPrice: Number.isFinite(lowestPrice) ? lowestPrice : Number(p.basePrice),
        };
      })
      .sort((a, b) => a.lowestPrice - b.lowestPrice);

    const bestPriced = ranked.slice(0, DIGEST_FEATURED_COUNT);
    const subscribers = await db.newsletterSubscriber.findMany({
      select: { email: true },
      take: 500,
    });

    if (subscribers.length === 0) {
      await db.notification.deleteMany({ where: { id: claimRowId } });
      return { notified: 0, skipped: true };
    }

    const appUrl = getAppUrl();
    const shopUrl = `${appUrl}/shop?sort=newest`;
    const adapter = getEmailAdapter();
    const digestItems = bestPriced.map(({ product, lowestPrice }) => ({
      title: product.title,
      categoryName: product.category.name,
      price: lowestPrice.toFixed(2),
      currency: product.baseCurrency,
      imageUrl: product.images[0]?.url?.startsWith("http") ? product.images[0].url : null,
      productUrl: `${appUrl}/product/${product.slug}`,
    }));

    let sentCount = 0;
    let sandboxCount = 0;
    let failedCount = 0;
    let lastSubject = `${activeProducts.length} New Arrivals — Best-Priced Picks Inside`;

    for (let i = 0; i < subscribers.length; i += 5) {
      const chunk = subscribers.slice(i, i + 5);
      const results = await Promise.allSettled(
        chunk.map(async (sub) => {
          const rendered = renderNewProductsDigestEmail({
            totalNewCount: activeProducts.length,
            items: digestItems,
            shopUrl,
            unsubscribeUrl: buildUnsubscribeUrl(sub.email),
            appUrl,
          });
          lastSubject = rendered.subject;
          return adapter.send({
            to: sub.email,
            subject: rendered.subject,
            html: rendered.html,
            templateKey: DIGEST_SENT_TEMPLATE_KEY,
          });
        })
      );
      for (const r of results) {
        if (r.status === "fulfilled") {
          if (r.value.status === "SENT") sentCount++;
          else if (r.value.status === "LOGGED_SANDBOX") sandboxCount++;
          else failedCount++;
        } else {
          failedCount++;
        }
      }
    }

    await db.notification.update({
      where: { id: claimRowId },
      data: {
        channel: "EMAIL",
        recipient: `${subscribers.length} subscribers`,
        subject: lastSubject,
        templateKey: DIGEST_SENT_TEMPLATE_KEY,
        status:
          sentCount > 0
            ? "SENT"
            : failedCount > 0 && sandboxCount === 0
            ? "FAILED"
            : "LOGGED_SANDBOX",
        metadata: {
          productIds: batchIds,
          featuredProductIds: bestPriced.map(({ product }) => product.id),
          totalNewCount: activeProducts.length,
          subscriberCount: subscribers.length,
          sentCount,
          sandboxCount,
          failedCount,
        },
        sentAt: sentCount > 0 ? new Date() : null,
      },
    });

    return { notified: sentCount + sandboxCount, skipped: false };
  } catch (err) {
    await db.notification
      .update({
        where: { id: claimRowId },
        data: {
          status: "FAILED",
          metadata: {
            productIds: batchIds,
            error: err instanceof Error ? err.message : "Digest dispatch failed",
          },
        },
      })
      .catch(() => {});
    return { notified: 0, skipped: false };
  }
}

/**
 * Queues newly published products and dispatches ONE collective digest email
 * every 10 products, highlighting the 3 best-priced active items from the batch.
 */
export async function notifySubscribersOfNewProducts(productIds: string[]): Promise<{
  queued: number;
  digestsSent: number;
  notified: number;
  skipped: boolean;
}> {
  const uniqueInput = Array.from(new Set(productIds.filter((id) => typeof id === "string" && id.trim().length > 0)));
  if (uniqueInput.length === 0) {
    return { queued: 0, digestsSent: 0, notified: 0, skipped: true };
  }

  const activeRows = await db.product.findMany({
    where: { id: { in: uniqueInput }, status: "ACTIVE" },
    select: { id: true, storeId: true },
  });
  if (activeRows.length === 0) {
    return { queued: 0, digestsSent: 0, notified: 0, skipped: true };
  }

  const byStore = new Map<string, string[]>();
  for (const row of activeRows) {
    const list = byStore.get(row.storeId) ?? [];
    list.push(row.id);
    byStore.set(row.storeId, list);
  }

  let totalNotified = 0;
  let totalDigestsSent = 0;
  let lastQueuedCount = 0;

  for (const [storeId, storeProductIds] of byStore.entries()) {
    const priorLogs = await db.notification.findMany({
      where: {
        storeId,
        templateKey: { in: [DIGEST_SENT_TEMPLATE_KEY, LEGACY_SINGLE_TEMPLATE_KEY] },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { metadata: true },
    });

    const alreadyAnnounced = new Set<string>();
    for (const log of priorLogs) {
      for (const id of readMetadataProductIds(log.metadata)) {
        alreadyAnnounced.add(id);
      }
    }

    const freshIds = storeProductIds.filter((id) => !alreadyAnnounced.has(id));
    if (freshIds.length === 0) continue;

    const claimedBatches: Array<{ claimRowId: string; batchIds: string[] }> = [];

    await db.$transaction(async (tx) => {
      const existingQueue = await tx.notification.findFirst({
        where: {
          storeId,
          templateKey: DIGEST_QUEUE_TEMPLATE_KEY,
          status: "QUEUED",
        },
        orderBy: { createdAt: "asc" },
      });

      const existingIds = existingQueue ? readMetadataProductIds(existingQueue.metadata) : [];
      const mergedIds = Array.from(new Set([...existingIds, ...freshIds]));

      if (mergedIds.length < DIGEST_BATCH_SIZE) {
        const subject = `New Arrivals Digest (${mergedIds.length}/${DIGEST_BATCH_SIZE} queued)`;
        const metadata = { productIds: mergedIds, batchSize: DIGEST_BATCH_SIZE };
        if (existingQueue) {
          await tx.notification.update({
            where: { id: existingQueue.id },
            data: { subject, metadata },
          });
        } else {
          await tx.notification.create({
            data: {
              storeId,
              channel: "EMAIL",
              recipient: "Digest queue",
              subject,
              templateKey: DIGEST_QUEUE_TEMPLATE_KEY,
              status: "QUEUED",
              metadata,
            },
          });
        }
        lastQueuedCount = mergedIds.length;
        return;
      }

      // Claim atomically so concurrent publishes cannot double-send the same batch
      let firstClaimRowId: string;
      const firstBatchIds = mergedIds.slice(0, DIGEST_BATCH_SIZE);
      if (existingQueue) {
        const claimed = await tx.notification.updateMany({
          where: { id: existingQueue.id, status: "QUEUED" },
          data: {
            status: "SENDING",
            subject: `New Arrivals Digest (sending ${firstBatchIds.length} items)`,
            metadata: { productIds: firstBatchIds, batchSize: DIGEST_BATCH_SIZE },
          },
        });
        if (claimed.count === 0) return;
        firstClaimRowId = existingQueue.id;
      } else {
        const created = await tx.notification.create({
          data: {
            storeId,
            channel: "EMAIL",
            recipient: "Digest queue",
            subject: `New Arrivals Digest (sending ${firstBatchIds.length} items)`,
            templateKey: DIGEST_QUEUE_TEMPLATE_KEY,
            status: "SENDING",
            metadata: { productIds: firstBatchIds, batchSize: DIGEST_BATCH_SIZE },
          },
          select: { id: true },
        });
        firstClaimRowId = created.id;
      }
      claimedBatches.push({ claimRowId: firstClaimRowId, batchIds: firstBatchIds });

      let offset = DIGEST_BATCH_SIZE;
      while (mergedIds.length - offset >= DIGEST_BATCH_SIZE) {
        const nextBatchIds = mergedIds.slice(offset, offset + DIGEST_BATCH_SIZE);
        const created = await tx.notification.create({
          data: {
            storeId,
            channel: "EMAIL",
            recipient: "Digest queue",
            subject: `New Arrivals Digest (sending ${nextBatchIds.length} items)`,
            templateKey: DIGEST_QUEUE_TEMPLATE_KEY,
            status: "SENDING",
            metadata: { productIds: nextBatchIds, batchSize: DIGEST_BATCH_SIZE },
          },
          select: { id: true },
        });
        claimedBatches.push({ claimRowId: created.id, batchIds: nextBatchIds });
        offset += DIGEST_BATCH_SIZE;
      }

      const remainder = mergedIds.slice(offset);
      if (remainder.length > 0) {
        await tx.notification.create({
          data: {
            storeId,
            channel: "EMAIL",
            recipient: "Digest queue",
            subject: `New Arrivals Digest (${remainder.length}/${DIGEST_BATCH_SIZE} queued)`,
            templateKey: DIGEST_QUEUE_TEMPLATE_KEY,
            status: "QUEUED",
            metadata: { productIds: remainder, batchSize: DIGEST_BATCH_SIZE },
          },
        });
      }
      lastQueuedCount = remainder.length;
    });

    for (const batch of claimedBatches) {
      const res = await dispatchDigestBatch(storeId, batch.claimRowId, batch.batchIds);
      if (!res.skipped) {
        totalDigestsSent++;
        totalNotified += res.notified;
      }
    }
  }

  return {
    queued: lastQueuedCount,
    digestsSent: totalDigestsSent,
    notified: totalNotified,
    skipped: totalDigestsSent === 0,
  };
}

/**
 * Single-product convenience wrapper — queues into the 10-product collective digest.
 */
export async function notifySubscribersOfNewProduct(productId: string): Promise<{
  notified: number;
  skipped: boolean;
}> {
  const res = await notifySubscribersOfNewProducts([productId]);
  return { notified: res.notified, skipped: res.skipped };
}
