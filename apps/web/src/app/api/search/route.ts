import { NextResponse } from "next/server";
import { queryStorefrontProducts } from "@/lib/store-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    const rawLimit = Number(url.searchParams.get("limit") ?? "6");
    const limit = Number.isFinite(rawLimit) ? Math.min(12, Math.max(1, Math.floor(rawLimit))) : 6;

    if (!q) {
      return NextResponse.json({ query: "", total: 0, items: [] });
    }

    const result = await queryStorefrontProducts({
      query: q,
      page: 1,
      pageSize: limit,
    });

    return NextResponse.json({
      query: q,
      total: result.total,
      items: result.items.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        categoryName: p.categoryName,
        basePrice: p.basePrice,
        maxPrice: p.maxPrice,
        currency: p.currency,
        primaryImage: p.primaryImage,
        inStock: p.inStock,
      })),
    });
  } catch {
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
