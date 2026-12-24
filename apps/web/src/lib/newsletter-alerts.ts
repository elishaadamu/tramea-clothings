import crypto from "node:crypto";
import { db } from "@tramea/database";
import {
  getEmailAdapter,
  renderNewProductEmail,
  renderNewsletterWelcomeEmail,
  renderUnsubscribeLinkEmail,
} from "@tramea/notifications";
import { sanitizeCustomerDescription } from "./customer-copy";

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

/**
 * Broadcasts a branded New Arrival email to newsletter subscribers when a product goes ACTIVE.
 * Deduplicated per productId so toggling status never spams subscribers twice.
 */
export async function notifySubscribersOfNewProduct(productId: string): Promise<{
  notified: number;
  skipped: boolean;
}> {
  const product = await db.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      storeId: true,
      slug: true,
      title: true,
      description: true,
      status: true,
      basePrice: true,
      baseCurrency: true,
      category: { select: { name: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
    },
  });

  if (!product || product.status !== "ACTIVE") {
    return { notified: 0, skipped: true };
  }

  // Deduplicate per productId
  const already = await db.notification.findFirst({
    where: {
      storeId: product.storeId,
      templateKey: "new-product-alert",
      metadata: {
        path: ["productId"],
        equals: product.id,
      },
    },
    select: { id: true },
  });
  if (already) return { notified: 0, skipped: true };

  const subscribers = await db.newsletterSubscriber.findMany({
    select: { email: true },
    take: 500,
  });
  if (subscribers.length === 0) {
    return { notified: 0, skipped: true };
  }

  const appUrl = getAppUrl();
  const productUrl = `${appUrl}/product/${product.slug}`;
  const cleanExcerpt = sanitizeCustomerDescription(product.description);
  const imageUrl = product.images[0]?.url?.startsWith("http")
    ? product.images[0].url
    : null;
  const adapter = getEmailAdapter();

  let sentCount = 0;
  let sandboxCount = 0;
  let failedCount = 0;

  // Process in small batches of 5 to keep SMTP friendly and stay well within serverless budgets
  for (let i = 0; i < subscribers.length; i += 5) {
    const chunk = subscribers.slice(i, i + 5);
    const results = await Promise.allSettled(
      chunk.map(async (sub) => {
        const rendered = renderNewProductEmail({
          title: product.title,
          categoryName: product.category.name,
          price: product.basePrice.toString(),
          currency: product.baseCurrency,
          imageUrl,
          excerpt: cleanExcerpt,
          productUrl,
          unsubscribeUrl: buildUnsubscribeUrl(sub.email),
          appUrl,
        });
        return adapter.send({
          to: sub.email,
          subject: rendered.subject,
          html: rendered.html,
          templateKey: "new-product-alert",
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

  try {
    await db.notification.create({
      data: {
        storeId: product.storeId,
        channel: "EMAIL",
        recipient: `${subscribers.length} subscribers`,
        subject: `New Arrival: ${product.title}`,
        templateKey: "new-product-alert",
        status: sentCount > 0 ? "SENT" : failedCount > 0 && sandboxCount === 0 ? "FAILED" : "LOGGED_SANDBOX",
        metadata: {
          productId: product.id,
          productSlug: product.slug,
          subscriberCount: subscribers.length,
          sentCount,
          sandboxCount,
          failedCount,
        },
        sentAt: sentCount > 0 ? new Date() : null,
      },
    });
  } catch {
    // Non-fatal log failure
  }

  return { notified: sentCount + sandboxCount, skipped: false };
}
