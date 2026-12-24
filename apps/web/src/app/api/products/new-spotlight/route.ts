import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { mapProductToCard, PRODUCT_CARD_INCLUDE } from "@/lib/store-data";
import { getNewArrivalCutoff } from "@/lib/new-arrival";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cutoff = getNewArrivalCutoff();
    const rows = await db.product.findMany({
      where: {
        status: "ACTIVE",
        createdAt: { gte: cutoff },
      },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: PRODUCT_CARD_INCLUDE,
    });

    return NextResponse.json(
      { items: rows.map(mapProductToCard) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[api/products/new-spotlight]", err);
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}
