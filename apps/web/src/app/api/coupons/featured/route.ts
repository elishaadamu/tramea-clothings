import { NextResponse } from "next/server";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const now = new Date();
    const rows = await db.coupon.findMany({
      where: {
        isActive: true,
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 6,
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
    });

    const promos = rows
      .filter((c) => c.usageLimit === null || c.usedCount < c.usageLimit)
      .slice(0, 3)
      .map((c) => ({
        code: c.code,
        description: c.description,
        discountType: c.discountType,
        discountValue: c.discountValue.toString(),
        minOrderAmount: c.minOrderAmount.toString(),
        expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
      }));

    return NextResponse.json(
      { promos },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
    );
  } catch {
    return NextResponse.json({ promos: [] });
  }
}
