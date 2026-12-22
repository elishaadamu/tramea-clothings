import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { CUSTOMER_FACING_STATUS_LABELS } from "@tramea/shared";
import { getSessionContext } from "@/lib/auth";

/**
 * Customer-facing order tracking endpoint.
 * Strictly strips internal supplier names, supplier IDs, costs, and margins!
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const orderNumber = searchParams.get("order")?.trim().toUpperCase();
  const email = searchParams.get("email")?.trim().toLowerCase();

  if (!orderNumber) {
    return NextResponse.json({ error: "Order number is required." }, { status: 422 });
  }

  const order = await db.order.findUnique({
    where: { orderNumber },
    include: {
      items: true,
      shipments: {
        include: { events: { orderBy: { occurredAt: "desc" } } },
        take: 1,
      },
      statusEvents: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "No order matched that reference number." }, { status: 404 });
  }

  const session = await getSessionContext();
  const ownsOrder = session && (session.userId === order.userId || session.isAdmin);
  const matchesEmail = email && order.customerEmail.toLowerCase() === email;

  if (!ownsOrder && !matchesEmail) {
    return NextResponse.json(
      { error: "Please enter the email address associated with this order to view tracking details." },
      { status: 403 }
    );
  }

  const shipment = order.shipments[0];
  return NextResponse.json({
    orderNumber: order.orderNumber,
    status: order.status,
    statusLabel: CUSTOMER_FACING_STATUS_LABELS[order.status],
    placedAt: order.createdAt.toISOString(),
    currency: order.currency,
    totalAmount: order.totalAmount.toString(),
    itemCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
    isDemo: order.isDemo,
    items: order.items.map((i) => ({
      title: i.productTitle,
      variantLabel: i.variantLabel,
      quantity: i.quantity,
      lineTotal: i.lineTotal.toString(),
      imageUrl: i.imageUrl,
    })),
    shipment: shipment
      ? {
          trackingNumber: shipment.trackingNumber,
          carrier: shipment.carrier,
          status: shipment.status,
          estimatedDeliveryAt: shipment.estimatedDeliveryAt?.toISOString() ?? null,
          deliveredAt: shipment.deliveredAt?.toISOString() ?? null,
          events: shipment.events.map((e) => ({
            status: e.status,
            location: e.location,
            description: e.description,
            occurredAt: e.occurredAt.toISOString(),
          })),
        }
      : null,
  });
}
