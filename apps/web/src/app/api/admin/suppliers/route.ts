import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { supplierSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function GET() {
  try {
    await requireAdminApi("suppliers:read");
    const suppliers = await db.supplier.findMany({
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { supplierProducts: true, supplierOrders: true } } },
    });
    return NextResponse.json({ suppliers });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load suppliers" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("suppliers:manage");
    const body = await req.json();
    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid supplier" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const supplier = await db.supplier.create({
      data: {
        storeId: store.id,
        code: parsed.data.code.toUpperCase(),
        name: parsed.data.name,
        adapterKey: parsed.data.adapterKey,
        country: parsed.data.country,
        status: parsed.data.status,
        reliabilityScore: parsed.data.reliabilityScore,
        avgProcessingDays: parsed.data.avgProcessingDays,
        notes: parsed.data.notes || null,
        isDemo: parsed.data.isDemo,
      },
    });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "SUPPLIER_CREATED",
      entityType: "Supplier",
      entityId: supplier.id,
      after: { code: supplier.code, adapterKey: supplier.adapterKey, isDemo: supplier.isDemo },
    });
    return NextResponse.json({ supplier }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create supplier" },
      { status: 500 }
    );
  }
}
