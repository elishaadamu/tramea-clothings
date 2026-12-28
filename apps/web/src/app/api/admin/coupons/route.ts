import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { couponSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import {
  deleteCouponCategoryScope,
  getCouponCategoryScopes,
  setCouponCategoryScope,
} from "@/lib/coupon-scopes";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi("discounts:manage");
    const store = await getDefaultStore();
    const [coupons, scopes, categories] = await Promise.all([
      db.coupon.findMany({
        where: { storeId: store.id },
        orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      }),
      getCouponCategoryScopes(),
      db.category.findMany({
        where: { storeId: store.id, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, slug: true },
      }),
    ]);
    const catNameBySlug = new Map(categories.map((cat) => [cat.slug.toLowerCase(), cat.name]));
    return NextResponse.json({
      coupons: coupons.map((c) => {
        const categorySlug = scopes[c.code.toUpperCase()] ?? null;
        return {
          ...c,
          discountValue: c.discountValue.toString(),
          minOrderAmount: c.minOrderAmount.toString(),
          maxDiscountAmount: c.maxDiscountAmount?.toString() ?? null,
          categorySlug,
          categoryName: categorySlug ? (catNameBySlug.get(categorySlug) ?? categorySlug) : null,
        };
      }),
      categories,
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
    const requestedCategorySlug =
      typeof body.categorySlug === "string" ? body.categorySlug.trim().toLowerCase() : "";
    let resolvedCategorySlug: string | null = null;
    let resolvedCategoryName: string | null = null;
    if (requestedCategorySlug) {
      const cat = await db.category.findFirst({
        where: { storeId: store.id, slug: requestedCategorySlug, isActive: true },
        select: { slug: true, name: true },
      });
      if (!cat) {
        return NextResponse.json({ error: "Selected category was not found." }, { status: 422 });
      }
      resolvedCategorySlug = cat.slug.toLowerCase();
      resolvedCategoryName = cat.name;
    }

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
    await setCouponCategoryScope(coupon.code, resolvedCategorySlug);
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: coupon.id,
      after: {
        code: coupon.code,
        value: coupon.discountValue.toString(),
        isActive: coupon.isActive,
        categorySlug: resolvedCategorySlug,
      },
    });
    return NextResponse.json(
      {
        coupon: {
          ...coupon,
          categorySlug: resolvedCategorySlug,
          categoryName: resolvedCategoryName,
        },
      },
      { status: 201 }
    );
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
      categorySlug?: string | null;
    };
    if (!body.id) {
      return NextResponse.json({ error: "Coupon ID required" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const existing = await db.coupon.findFirst({ where: { id: body.id, storeId: store.id } });
    if (!existing) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }

    let nextCategorySlug: string | null | undefined = undefined;
    if (body.categorySlug === null || body.categorySlug === "") {
      nextCategorySlug = null;
    } else if (typeof body.categorySlug === "string") {
      const cleanSlug = body.categorySlug.trim().toLowerCase();
      const cat = await db.category.findFirst({
        where: { storeId: store.id, slug: cleanSlug, isActive: true },
        select: { slug: true },
      });
      if (!cat) {
        return NextResponse.json({ error: "Selected category was not found." }, { status: 422 });
      }
      nextCategorySlug = cat.slug.toLowerCase();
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

    if (nextCategorySlug !== undefined) {
      await setCouponCategoryScope(coupon.code, nextCategorySlug, existing.code);
    } else if (existing.code.toUpperCase() !== coupon.code.toUpperCase()) {
      const currentScopes = await getCouponCategoryScopes();
      const carriedScope = currentScopes[existing.code.toUpperCase()] ?? null;
      await setCouponCategoryScope(coupon.code, carriedScope, existing.code);
    }

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "COUPON_UPDATED",
      entityType: "Coupon",
      entityId: coupon.id,
      after: {
        code: coupon.code,
        isActive: coupon.isActive,
        ...(nextCategorySlug !== undefined ? { categorySlug: nextCategorySlug } : {}),
      },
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
    await deleteCouponCategoryScope(existing.code);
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
