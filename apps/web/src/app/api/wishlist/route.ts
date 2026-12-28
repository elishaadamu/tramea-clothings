import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { requireSessionApi } from "@/lib/auth";
import { AppError } from "@tramea/shared";
import { mapProductToCard, PRODUCT_CARD_INCLUDE } from "@/lib/store-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await requireSessionApi();
    const idsOnly = new URL(req.url).searchParams.get("idsOnly") === "1";

    if (idsOnly) {
      const wishlist = await db.wishlist.findUnique({
        where: { userId: session.userId },
        select: {
          items: {
            select: { productId: true },
          },
        },
      });
      const productIds = (wishlist?.items ?? []).map((it) => it.productId);
      return NextResponse.json(
        { productIds },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const wishlist = await db.wishlist.findUnique({
      where: { userId: session.userId },
      include: {
        items: {
          orderBy: { createdAt: "desc" },
          include: {
            product: {
              include: PRODUCT_CARD_INCLUDE,
            },
          },
        },
      },
    });

    const items = (wishlist?.items ?? [])
      .filter((it) => it.product && it.product.status === "ACTIVE")
      .map((it) => mapProductToCard(it.product));

    return NextResponse.json(
      {
        items,
        productIds: items.map((p) => p.id),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to load wishlist" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSessionApi();
    const body = (await req.json()) as { productId?: string; variantId?: string };
    if (!body.productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 422 });
    }

    const wishlist = await db.wishlist.upsert({
      where: { userId: session.userId },
      update: {},
      create: { userId: session.userId },
    });

    const existing = await db.wishlistItem.findUnique({
      where: { wishlistId_productId: { wishlistId: wishlist.id, productId: body.productId } },
    });
    if (existing) {
      await db.wishlistItem.delete({ where: { id: existing.id } });
      return NextResponse.json({ saved: false, productId: body.productId });
    }
    await db.wishlistItem.create({
      data: { wishlistId: wishlist.id, productId: body.productId, variantId: body.variantId ?? null },
    });
    return NextResponse.json({ saved: true, productId: body.productId }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}
