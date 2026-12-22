import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { refundSchema } from "@tramea/validation";
import { AppError, compareMoney } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("payments:refund");
    const body = await req.json();
    const parsed = refundSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid refund request" }, { status: 422 });
    }
    const order = await db.order.findUnique({
      where: { id: parsed.data.orderId },
      include: { payments: { where: { status: "SUCCESS" }, take: 1 } },
    });
    if (!order || order.payments.length === 0) {
      return NextResponse.json({ error: "No successful payment found for this order." }, { status: 404 });
    }
    const payment = order.payments[0]!;
    if (compareMoney(parsed.data.amount, payment.amount.toString()) > 0) {
      return NextResponse.json({ error: "Refund amount exceeds captured payment." }, { status: 422 });
    }

    const refund = await db.$transaction(async (tx) => {
      const ref = await tx.refund.create({
        data: {
          orderId: order.id,
          paymentId: payment.id,
          amount: parsed.data.amount,
          currency: order.currency,
          reason: parsed.data.reason,
          status: order.isDemo ? "COMPLETED" : "PENDING",
          providerReference: order.isDemo ? `DEMO-REF-${Date.now().toString(36).toUpperCase()}` : null,
          initiatedBy: session.userId,
          processedAt: order.isDemo ? new Date() : null,
        },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { status: order.isDemo ? "REFUNDED" : "REFUND_PENDING" },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status:
            compareMoney(parsed.data.amount, payment.amount.toString()) === 0
              ? "REFUNDED"
              : "PARTIALLY_REFUNDED",
        },
      });
      await tx.orderStatusEvent.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: order.isDemo ? "REFUNDED" : "REFUND_PENDING",
          actorId: session.userId,
          reason: `Refund initiated: ${parsed.data.reason}`,
        },
      });
      return ref;
    });

    const store = await getDefaultStore();
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "REFUND_PROCESSED",
      entityType: "Refund",
      entityId: refund.id,
      after: { orderNumber: order.orderNumber, amount: parsed.data.amount, isDemo: order.isDemo },
    });
    return NextResponse.json({ refund }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to create refund" }, { status: 500 });
  }
}
