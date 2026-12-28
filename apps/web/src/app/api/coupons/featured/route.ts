import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { getCouponCategoryScopes } from "@/lib/coupon-scopes";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const now = new Date();
    const [rows, scopes, categories] = await Promise.all([
      db.coupon.findMany({
        where: {
          isActive: true,
          OR: [{ startsAt: null }, { startsAt: { lte: now } }],
          AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 24,
        select: {
          code: true,
          description: true,
          discountType: true,
          discountValue: true,
          minOrderAmount: true,
          usageLimit: true,
          usedCount: true,
          expiresAt: true,
        },
      }),
      getCouponCategoryScopes(),
      db.category.findMany({
        where: { isActive: true },
        select: { slug: true, name: true },
      }),
    ]);

    const catNameBySlug = new Map(categories.map((c) => [c.slug.toLowerCase(), c.name]));

    const promos = rows
      .filter((c) => c.usageLimit === null || c.usedCount < c.usageLimit)
      .map((c) => {
        const categorySlug = scopes[c.code.toUpperCase()] ?? null;
        return {
          code: c.code,
          description: c.description,
          discountType: c.discountType,
          discountValue: c.discountValue.toString(),
          minOrderAmount: c.minOrderAmount.toString(),
          expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
          categorySlug,
          categoryName: categorySlug ? (catNameBySlug.get(categorySlug) ?? categorySlug) : null,
        };
      });

    return NextResponse.json(
      { promos },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
    );
  } catch {
    return NextResponse.json({ promos: [] });
  }
}
