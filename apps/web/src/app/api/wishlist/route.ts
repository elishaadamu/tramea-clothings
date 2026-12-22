import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { requireSessionApi } from "@/lib/auth";
import { AppError } from "@tramea/shared";

export async function GET() {
  try {
    const session = await requireSessionApi();
    const wishlist = await db.wishlist.findUnique({
      where: { userId: session.userId },
      include: {
        items: {
          orderBy: { createdAt: "desc" },
          include: {
            product: {
              include: {
                images: { orderBy: { sortOrder: "asc" }, take: 1 },
                category: true,
                variants: { where: { isActive: true }, take: 1 },
              },
            },
          },
        },
      },
    });
    return NextResponse.json({
      items: (wishlist?.items ?? []).map((it) => ({
        id: it.id,
        productId: it.productId,
        slug: it.product.slug,
        title: it.product.title,
        categoryName: it.product.category.name,
        basePrice: it.product.basePrice.toString(),
        imageUrl: it.product.images[0]?.url ?? "/images/cat-clothing.jpg",
        firstVariantId: it.product.variants[0]?.id ?? null,
      })),
    });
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
      return NextResponse.json({ saved: false });
    }
    await db.wishlistItem.create({
      data: { wishlistId: wishlist.id, productId: body.productId, variantId: body.variantId ?? null },
    });
    return NextResponse.json({ saved: true }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}
