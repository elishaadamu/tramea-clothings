import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { couponSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("discounts:manage");
    const body = await req.json();
    const parsed = couponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid coupon" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const coupon = await db.coupon.create({
      data: {
        storeId: store.id,
        code: parsed.data.code,
        description: parsed.data.description || null,
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        minOrderAmount: parsed.data.minOrderAmount,
        maxDiscountAmount: parsed.data.maxDiscountAmount || null,
        usageLimit: parsed.data.usageLimit ?? null,
        isActive: parsed.data.isActive,
      },
    });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: coupon.id,
      after: { code: coupon.code, value: coupon.discountValue.toString() },
    });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to create coupon" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await requireAdminApi("discounts:manage");
    const body = (await req.json()) as { id?: string; isActive?: boolean };
    if (!body.id) return NextResponse.json({ error: "Coupon ID required" }, { status: 422 });
    const coupon = await db.coupon.update({ where: { id: body.id }, data: { isActive: Boolean(body.isActive) } });
    return NextResponse.json({ coupon });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to update coupon" }, { status: 500 });
  }
}
