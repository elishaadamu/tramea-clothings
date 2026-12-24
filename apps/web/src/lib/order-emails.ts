import { db } from "@tramea/database";
import {
  getEmailAdapter,
  renderReviewRequestEmail,
  renderShipmentTrackingEmail,
} from "@tramea/notifications";

function resolveAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    "https://tramea-clothings.vercel.app"
  ).replace(/\/$/, "");
}

/**
 * Dispatches deduplicated customer emails when an order transitions to SHIPPED, IN_TRANSIT, or DELIVERED.
 * Uses SMTP (`SmtpEmailAdapter`) when configured; otherwise records previews in Notification table (`LOGGED_SANDBOX`).
 */
export async function sendOrderLifecycleEmails(params: {
  orderId: string;
  toStatus: string;
  carrier?: string;
  trackingNumber?: string;
}) {
  if (!["SHIPPED", "IN_TRANSIT", "DELIVERED"].includes(params.toStatus)) {
    return;
  }

  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: {
      items: {
        include: {
          product: { select: { slug: true } },
        },
      },
      shipments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!order) return;

  const baseUrl = resolveAppBaseUrl();
  const adapter = getEmailAdapter();
  const latestShipment = order.shipments[0];
  const addr = (order.shippingAddress ?? {}) as Record<string, string>;
  const shippingAddressLine = [addr.line1, addr.city, addr.state, addr.country]
    .filter(Boolean)
    .join(", ");

  const carrier = params.carrier || latestShipment?.carrier || "TRAMÉA Courier";
  const trackingNumber =
    params.trackingNumber || latestShipment?.trackingNumber || "Pending carrier scan";
  const trackingPageUrl = `${baseUrl}/track?order=${encodeURIComponent(order.orderNumber)}`;

  // 1. Shipped / In Transit / Delivered update email (includes product list + destination)
  const trackingTemplateKey =
    params.toStatus === "DELIVERED" ? "shipment-delivered" : "shipment-tracking";

  const alreadySentUpdate = await db.notification.findFirst({
    where: {
      relatedOrderId: order.id,
      templateKey: trackingTemplateKey,
    },
    select: { id: true },
  });

  if (!alreadySentUpdate) {
    const statusLabel =
      params.toStatus === "DELIVERED"
        ? "Delivered"
        : params.toStatus === "IN_TRANSIT"
        ? "In Transit"
        : "Shipped";

    const email = renderShipmentTrackingEmail({
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      carrier,
      trackingNumber,
      statusLabel,
      trackingPageUrl,
      shippingAddressLine,
      items: order.items.map((i) => ({
        title: i.productTitle,
        variantLabel: i.variantLabel,
        quantity: i.quantity,
      })),
      appUrl: baseUrl,
    });

    const sent = await adapter.send({
      to: order.customerEmail,
      subject: email.subject,
      html: email.html,
      templateKey: trackingTemplateKey,
      relatedOrderId: order.id,
    });

    await db.notification.create({
      data: {
        storeId: order.storeId,
        channel: "EMAIL",
        recipient: order.customerEmail,
        subject: email.subject,
        templateKey: trackingTemplateKey,
        status: sent.status,
        htmlPreview: email.html,
        relatedOrderId: order.id,
        sentAt: new Date(),
      },
    });
  }

  // 2. Post-delivery Verified Buyer Review Invitation email
  if (params.toStatus === "DELIVERED") {
    const alreadySentReview = await db.notification.findFirst({
      where: {
        relatedOrderId: order.id,
        templateKey: "review-request",
      },
      select: { id: true },
    });

    if (!alreadySentReview && order.items.length > 0) {
      const reviewItemsMap = new Map<string, { title: string; variantLabel: string; reviewUrl: string }>();
      for (const item of order.items) {
        if (reviewItemsMap.has(item.productId)) continue;
        reviewItemsMap.set(item.productId, {
          title: item.productTitle,
          variantLabel: item.variantLabel,
          reviewUrl: `${baseUrl}/product/${encodeURIComponent(item.product.slug)}#reviews`,
        });
      }

      const reviewEmail = renderReviewRequestEmail({
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        items: Array.from(reviewItemsMap.values()),
        appUrl: baseUrl,
      });

      const sent = await adapter.send({
        to: order.customerEmail,
        subject: reviewEmail.subject,
        html: reviewEmail.html,
        templateKey: "review-request",
        relatedOrderId: order.id,
      });

      await db.notification.create({
        data: {
          storeId: order.storeId,
          channel: "EMAIL",
          recipient: order.customerEmail,
          subject: reviewEmail.subject,
          templateKey: "review-request",
          status: sent.status,
          htmlPreview: reviewEmail.html,
          relatedOrderId: order.id,
          sentAt: new Date(),
        },
      });
    }
  }
}
