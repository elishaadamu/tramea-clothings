import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { supplierOrderActionSchema } from "@tramea/validation";
import { AppError, assertSupplierOrderTransition } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { dispatchMiterlineJob } from "@/lib/suppliers";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminApi("supplier_orders:approve");
    const { id } = await context.params;
    const body = (await req.json()) as { action?: string; reason?: string; simulateFailure?: boolean };
    const parsed = supplierOrderActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid action" }, { status: 422 });
    }

    const store = await getDefaultStore();
    const so = await db.supplierOrder.findUnique({ where: { id }, include: { order: true } });
    if (!so) return NextResponse.json({ error: "Supplier order not found" }, { status: 404 });

    switch (parsed.data.action) {
      case "APPROVE": {
        assertSupplierOrderTransition(so.status, "APPROVED");
        const updated = await db.supplierOrder.update({
          where: { id },
          data: {
            status: "APPROVED",
            fulfilmentStatus: "APPROVED_FOR_DISPATCH",
            approvedBy: session.userId,
            approvedAt: new Date(),
            lastError: null,
          },
        });
        await logAuditEvent({
          storeId: store.id,
          actorId: session.userId,
          actorEmail: session.email,
          action: "SUPPLIER_ORDER_APPROVED",
          entityType: "SupplierOrder",
          entityId: id,
          after: { supplierOrderNumber: so.supplierOrderNumber, isDemo: so.isDemo },
        });
        return NextResponse.json({ supplierOrder: updated });
      }

      case "SUBMIT":
      case "RETRY": {
        if (so.status === "AWAITING_APPROVAL") {
          throw new AppError(
            "APPROVAL_REQUIRED",
            "Approve the supplier order first before submitting to the supplier.",
            409
          );
        }
        const jobRes = await dispatchMiterlineJob({
          storeId: store.id,
          queueName: "supplier-order-submit",
          payload: { supplierOrderId: so.id, simulateFailure: Boolean(body.simulateFailure) },
          idempotencyKey: `supord:${so.id}:${Date.now()}`,
          createdBy: session.userId,
        });
        const refreshed = await db.supplierOrder.findUnique({ where: { id } });
        return NextResponse.json({ supplierOrder: refreshed, job: jobRes.syncJob, executionMode: jobRes.mode });
      }

      case "SYNC_TRACKING": {
        const jobRes = await dispatchMiterlineJob({
          storeId: store.id,
          queueName: "tracking-sync",
          payload: { supplierOrderId: so.id },
          idempotencyKey: `trk:${so.id}:${Date.now()}`,
          createdBy: session.userId,
        });
        const refreshed = await db.supplierOrder.findUnique({ where: { id }, include: { shipment: { include: { events: true } } } });
        return NextResponse.json({ supplierOrder: refreshed, job: jobRes.syncJob, executionMode: jobRes.mode });
      }

      case "CANCEL": {
        assertSupplierOrderTransition(so.status, "CANCELLED");
        const updated = await db.supplierOrder.update({
          where: { id },
          data: { status: "CANCELLED", fulfilmentStatus: "CANCELLED_BY_ADMIN" },
        });
        await logAuditEvent({
          storeId: store.id,
          actorId: session.userId,
          actorEmail: session.email,
          action: "SUPPLIER_ORDER_CANCELLED",
          entityType: "SupplierOrder",
          entityId: id,
          after: { reason: parsed.data.reason },
        });
        return NextResponse.json({ supplierOrder: updated });
      }
    }
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Supplier order action failed" },
      { status: 500 }
    );
  }
}
