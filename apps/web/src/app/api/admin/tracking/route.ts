import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { sendOrderLifecycleEmails } from "@/lib/order-emails";

const VALID_SHIPMENT_STATUSES = new Set([
  "LABEL_CREATED",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "EXCEPTION",
]);

export async function GET() {
  try {
    await requireAdminApi("orders:manage");
    const store = await getDefaultStore();
    const [shipments, orders] = await Promise.all([
      db.shipment.findMany({
        where: { order: { storeId: store.id } },
        orderBy: { updatedAt: "desc" },
        include: {
          order: { select: { id: true, orderNumber: true, customerName: true, status: true } },
          events: { orderBy: { occurredAt: "desc" } },
        },
      }),
      db.order.findMany({
        where: { storeId: store.id, status: { notIn: ["CANCELLED", "REFUNDED", "PENDING_PAYMENT"] } },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, orderNumber: true, customerName: true, status: true },
      }),
    ]);
    return NextResponse.json({ shipments, orders });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load tracking records" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("orders:manage");
    const body = (await req.json()) as {
      orderId?: string;
      trackingNumber?: string;
      carrier?: string;
      trackingUrl?: string;
      status?: string;
      location?: string;
      description?: string;
    };

    const orderId = body.orderId?.trim();
    const trackingNumber = body.trackingNumber?.trim();
    const carrier = body.carrier?.trim();
    const status = (body.status ?? "IN_TRANSIT").trim().toUpperCase();

    if (!orderId || !trackingNumber || !carrier) {
      return NextResponse.json(
        { error: "Order, carrier, and tracking number are required." },
        { status: 422 }
      );
    }
    if (!VALID_SHIPMENT_STATUSES.has(status)) {
      return NextResponse.json({ error: "Invalid shipment status." }, { status: 422 });
    }

    const store = await getDefaultStore();
    const order = await db.order.findFirst({ where: { id: orderId, storeId: store.id } });
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

    const shipmentStatus = status as
      | "LABEL_CREATED"
      | "IN_TRANSIT"
      | "OUT_FOR_DELIVERY"
      | "DELIVERED"
      | "EXCEPTION";

    const nextOrderStatus =
      shipmentStatus === "DELIVERED"
        ? "DELIVERED"
        : shipmentStatus === "LABEL_CREATED"
        ? "SHIPPED"
        : "IN_TRANSIT";

    const now = new Date();
    const shipment = await db.$transaction(async (tx) => {
      const existingByTracking = await tx.shipment.findUnique({ where: { trackingNumber } });
      const rec = existingByTracking
        ? await tx.shipment.update({
            where: { id: existingByTracking.id },
            data: {
              carrier,
              trackingUrl: body.trackingUrl?.trim() || existingByTracking.trackingUrl,
              status: shipmentStatus,
              ...(shipmentStatus === "DELIVERED" ? { deliveredAt: now } : {}),
            },
          })
        : await tx.shipment.create({
            data: {
              orderId: order.id,
              trackingNumber,
              carrier,
              trackingUrl: body.trackingUrl?.trim() || null,
              status: shipmentStatus,
              shippedAt: now,
              ...(shipmentStatus === "DELIVERED" ? { deliveredAt: now } : {}),
            },
          });

      await tx.trackingEvent.create({
        data: {
          shipmentId: rec.id,
          status: shipmentStatus,
          location: body.location?.trim() || "Dispatch Hub",
          description:
            body.description?.trim() ||
            (shipmentStatus === "DELIVERED"
              ? "Parcel delivered to recipient."
              : shipmentStatus === "LABEL_CREATED"
              ? "Shipping label created and parcel prepared for dispatch."
              : "Parcel is in transit with carrier."),
          source: "ADMIN_MANUAL",
          occurredAt: now,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: nextOrderStatus },
      });

      await tx.orderStatusEvent.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: nextOrderStatus,
          actorId: session.userId,
          reason: `Tracking ${trackingNumber} (${carrier}) updated to ${shipmentStatus}`,
        },
      });

      return rec;
    });

    await sendOrderLifecycleEmails({
      orderId: order.id,
      toStatus: nextOrderStatus,
      carrier,
      trackingNumber,
    }).catch((err) => console.error("Manual tracking email failed:", err));

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "SHIPMENT_TRACKING_UPDATED",
      entityType: "Shipment",
      entityId: shipment.id,
      after: { orderNumber: order.orderNumber, trackingNumber, carrier, status: shipmentStatus },
    });

    return NextResponse.json({ shipment, orderStatus: nextOrderStatus }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save tracking update" },
      { status: 500 }
    );
  }
}
