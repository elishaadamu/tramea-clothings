import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { couponSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi("discounts:manage");
    const store = await getDefaultStore();
    const coupons = await db.coupon.findMany({
      where: { storeId: store.id },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({
      coupons: coupons.map((c) => ({
        ...c,
        discountValue: c.discountValue.toString(),
        minOrderAmount: c.minOrderAmount.toString(),
        maxDiscountAmount: c.maxDiscountAmount?.toString() ?? null,
      })),
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to load coupons" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("discounts:manage");
    const body = (await req.json()) as Record<string, unknown>;
    const parsed = couponSchema.safeParse({
      ...body,
      code: typeof body.code === "string" ? body.code.trim().toUpperCase() : body.code,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid coupon" },
        { status: 422 }
      );
    }

    const expiresAtRaw =
      typeof body.expiresAt === "string" && body.expiresAt.trim()
        ? new Date(body.expiresAt)
        : null;
    const expiresAt =
      expiresAtRaw && !Number.isNaN(expiresAtRaw.getTime()) ? expiresAtRaw : null;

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
        expiresAt,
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
      after: { code: coupon.code, value: coupon.discountValue.toString(), isActive: coupon.isActive },
    });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json({ error: "A discount code with that name already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create coupon" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireAdminApi("discounts:manage");
    const body = (await req.json()) as {
      id?: string;
      code?: string;
      description?: string | null;
      discountType?: "PERCENTAGE" | "FIXED";
      discountValue?: string;
      minOrderAmount?: string;
      usageLimit?: number | null;
      expiresAt?: string | null;
      isActive?: boolean;
    };
    if (!body.id) {
      return NextResponse.json({ error: "Coupon ID required" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const existing = await db.coupon.findFirst({ where: { id: body.id, storeId: store.id } });
    if (!existing) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }

    const parsedDate =
      body.expiresAt === null || body.expiresAt === ""
        ? null
        : typeof body.expiresAt === "string"
        ? (() => {
            const d = new Date(body.expiresAt);
            return Number.isNaN(d.getTime()) ? undefined : d;
          })()
        : undefined;

    const cleanMoney = (val: string | undefined): string | undefined => {
      if (val === undefined) return undefined;
      const n = Number(String(val).replace(/[^0-9.]/g, ""));
      return Number.isFinite(n) && n >= 0 ? n.toFixed(2) : undefined;
    };

    const coupon = await db.coupon.update({
      where: { id: existing.id },
      data: {
        ...(body.code?.trim() ? { code: body.code.trim().toUpperCase() } : {}),
        ...(body.description !== undefined ? { description: body.description?.trim() || null } : {}),
        ...(body.discountType === "PERCENTAGE" || body.discountType === "FIXED"
          ? { discountType: body.discountType }
          : {}),
        ...(cleanMoney(body.discountValue) !== undefined
          ? { discountValue: cleanMoney(body.discountValue) }
          : {}),
        ...(cleanMoney(body.minOrderAmount) !== undefined
          ? { minOrderAmount: cleanMoney(body.minOrderAmount) }
          : {}),
        ...(body.usageLimit === null
          ? { usageLimit: null }
          : typeof body.usageLimit === "number" && Number.isFinite(body.usageLimit)
          ? { usageLimit: Math.max(1, Math.floor(body.usageLimit)) }
          : {}),
        ...(parsedDate !== undefined ? { expiresAt: parsedDate } : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      },
    });

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "COUPON_UPDATED",
      entityType: "Coupon",
      entityId: coupon.id,
      after: { code: coupon.code, isActive: coupon.isActive },
    });
    return NextResponse.json({ coupon });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to update coupon" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireAdminApi("discounts:manage");
    const body = (await req.json().catch(() => ({}))) as { id?: string };
    const id = body.id ?? new URL(req.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Coupon ID required" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const existing = await db.coupon.findFirst({ where: { id, storeId: store.id } });
    if (!existing) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }
    await db.coupon.delete({ where: { id: existing.id } });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "COUPON_DELETED",
      entityType: "Coupon",
      entityId: existing.id,
      before: { code: existing.code },
    });
    return NextResponse.json({ deleted: true, id: existing.id });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to delete coupon" }, { status: 500 });
  }
}
