import { NextResponse } from "next/server";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { dispatchMiterlineJob, type MiterlineQueueName } from "@/lib/suppliers";

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("jobs:retry");
    const body = (await req.json()) as {
      queueName?: MiterlineQueueName;
      payload?: Record<string, unknown>;
    };
    const allowed: MiterlineQueueName[] = [
      "inventory-sync",
      "price-sync",
      "product-update",
      "order-status-sync",
      "tracking-sync",
    ];
    if (!body.queueName || !allowed.includes(body.queueName)) {
      return NextResponse.json({ error: "Unsupported queue name" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const res = await dispatchMiterlineJob({
      storeId: store.id,
      queueName: body.queueName,
      payload: body.payload ?? {},
      idempotencyKey: `manual:${body.queueName}:${Date.now()}`,
      createdBy: session.userId,
    });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "SYNC_JOB_TRIGGERED",
      entityType: "SyncJob",
      entityId: res.syncJob.id,
      after: { queueName: body.queueName, mode: res.mode, status: res.syncJob.status },
    });
    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Job execution failed" },
      { status: 500 }
    );
  }
}
