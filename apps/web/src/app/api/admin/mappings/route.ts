import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { mappingCreateSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("suppliers:manage");
    const body = await req.json();
    const parsed = mappingCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid mapping" }, { status: 422 });
    }
    const sv = await db.supplierVariant.findUnique({
      where: { id: parsed.data.supplierVariantId },
      include: { supplierProduct: true },
    });
    if (!sv) return NextResponse.json({ error: "Supplier variant not found" }, { status: 404 });

    if (parsed.data.isPrimary) {
      await db.productMapping.updateMany({
        where: { storeVariantId: parsed.data.storeVariantId },
        data: { isPrimary: false },
      });
    }

    const mapping = await db.productMapping.upsert({
      where: {
        storeVariantId_supplierVariantId: {
          storeVariantId: parsed.data.storeVariantId,
          supplierVariantId: parsed.data.supplierVariantId,
        },
      },
      update: {
        isPrimary: parsed.data.isPrimary,
        priority: parsed.data.priority,
        mappingStatus: "MAPPED",
        attributeNotes: parsed.data.attributeNotes || null,
        verifiedBy: session.userId,
        verifiedAt: new Date(),
      },
      create: {
        storeVariantId: parsed.data.storeVariantId,
        supplierVariantId: parsed.data.supplierVariantId,
        supplierId: sv.supplierProduct.supplierId,
        isPrimary: parsed.data.isPrimary,
        priority: parsed.data.priority,
        mappingStatus: "MAPPED",
        attributeNotes: parsed.data.attributeNotes || null,
        verifiedBy: session.userId,
        verifiedAt: new Date(),
      },
    });

    const store = await getDefaultStore();
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "VARIANT_MAPPING_SAVED",
      entityType: "ProductMapping",
      entityId: mapping.id,
      after: { storeVariantId: mapping.storeVariantId, supplierVariantId: mapping.supplierVariantId, isPrimary: mapping.isPrimary },
    });
    return NextResponse.json({ mapping }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to save mapping" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdminApi("suppliers:manage");
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Mapping ID required" }, { status: 422 });
    await db.productMapping.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to delete mapping" }, { status: 500 });
  }
}
