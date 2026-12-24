import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { mapProductToCard, PRODUCT_CARD_INCLUDE } from "@/lib/store-data";

export const dynamic = "force-dynamic";

function parseCsvList(value: string | null, maxItems: number): string[] {
  if (!value) return [];
  return Array.from(
    new Set(
      value
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.length <= 80)
    )
  ).slice(0, maxItems);
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const ids = parseCsvList(searchParams.get("ids"), 20);
    const categories = parseCsvList(searchParams.get("categories"), 6);
    const excludeIds = parseCsvList(searchParams.get("exclude"), 12);
    const rawLimit = Number(searchParams.get("limit") ?? "4");
    const limit = Number.isFinite(rawLimit) ? Math.min(12, Math.max(1, Math.floor(rawLimit))) : 4;

    if (ids.length === 0 && categories.length === 0) {
      return NextResponse.json({ items: [] });
    }

    const excludedSet = new Set(excludeIds);
    const chosen: Array<ReturnType<typeof mapProductToCard>> = [];
    const seen = new Set<string>(excludedSet);

    if (ids.length > 0) {
      const targetIds = ids.filter((id) => !excludedSet.has(id));
      if (targetIds.length > 0) {
        const directRows = await db.product.findMany({
          where: {
            status: "ACTIVE",
            id: { in: targetIds },
          },
          include: PRODUCT_CARD_INCLUDE,
        });
        const byId = new Map(directRows.map((row) => [row.id, row]));
        for (const id of targetIds) {
          if (chosen.length >= limit) break;
          const row = byId.get(id);
          if (!row || seen.has(row.id)) continue;
          seen.add(row.id);
          chosen.push(mapProductToCard(row));
        }
      }
    }

    // Fill remaining slots with active pieces from the shopper's most-browsed categories
    if (chosen.length < limit && categories.length > 0) {
      const remaining = limit - chosen.length;
      const relatedRows = await db.product.findMany({
        where: {
          status: "ACTIVE",
          id: { notIn: Array.from(seen) },
          category: { slug: { in: categories } },
        },
        orderBy: [{ isBestseller: "desc" }, { createdAt: "desc" }],
        take: remaining,
        include: PRODUCT_CARD_INCLUDE,
      });
      for (const row of relatedRows) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        chosen.push(mapProductToCard(row));
      }
    }

    return NextResponse.json({ items: chosen });
  } catch (err) {
    console.error("[api/recommendations]", err);
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}
