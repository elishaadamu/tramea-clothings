import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { orderStatusUpdateSchema } from "@tramea/validation";
import { AppError, assertCustomerOrderTransition } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { sendOrderLifecycleEmails } from "@/lib/order-emails";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminApi("orders:manage");
    const { id } = await context.params;
    const body = await req.json();
    const parsed = orderStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid status" }, { status: 422 });
    }
    const order = await db.order.findUnique({ where: { id } });
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    assertCustomerOrderTransition(order.status, parsed.data.toStatus);

    const updated = await db.$transaction(async (tx) => {
      const next = await tx.order.update({
        where: { id },
        data: { status: parsed.data.toStatus },
      });
      await tx.orderStatusEvent.create({
        data: {
          orderId: id,
          fromStatus: order.status,
          toStatus: parsed.data.toStatus,
          actorId: session.userId,
          reason: parsed.data.reason ?? `Status changed by ${session.name}`,
        },
      });
      return next;
    });

    await sendOrderLifecycleEmails({
      orderId: id,
      toStatus: updated.status,
    }).catch((err) => console.error("Order lifecycle email failed:", err));

    const store = await getDefaultStore();
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "ORDER_STATUS_UPDATED",
      entityType: "Order",
      entityId: id,
      before: { status: order.status },
      after: { status: updated.status },
    });
    return NextResponse.json({ order: updated });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to update order status" }, { status: 500 });
  }
}
