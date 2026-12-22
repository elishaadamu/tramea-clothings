import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { productCreateSchema } from "@tramea/validation";
import { AppError, slugify } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function GET() {
  try {
    await requireAdminApi("products:read");
    const products = await db.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: { include: { inventory: true, mappings: true } },
      },
    });
    return NextResponse.json({ products });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("products:write");
    const body = await req.json();
    const parsed = productCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid product" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const slug = parsed.data.slug?.trim() || `${slugify(parsed.data.title)}-${Date.now().toString(36).slice(-4)}`;

    const product = await db.product.create({
      data: {
        storeId: store.id,
        categoryId: parsed.data.categoryId,
        sku: parsed.data.sku,
        slug,
        title: parsed.data.title,
        subtitle: parsed.data.subtitle || null,
        description: parsed.data.description,
        basePrice: parsed.data.basePrice,
        compareAtPrice: parsed.data.compareAtPrice || null,
        baseCurrency: parsed.data.currency,
        status: parsed.data.status,
        isFeatured: parsed.data.isFeatured,
        isBestseller: parsed.data.isBestseller,
        isNewArrival: parsed.data.isNewArrival,
        sizeGuideType: parsed.data.sizeGuideType,
        isDemo: false,
      },
    });

    await db.productImage.create({
      data: {
        productId: product.id,
        url: "/images/cat-clothing.jpg",
        altText: `${product.title} preview`,
        sortOrder: 0,
        isPrimary: true,
      },
    });

    const variant = await db.productVariant.create({
      data: {
        productId: product.id,
        sku: `${product.sku}-DEF-OS`,
        title: "Default / Standard",
        price: parsed.data.basePrice,
        currency: parsed.data.currency,
        availabilityStatus: "IN_STOCK",
      },
    });
    await db.inventory.create({
      data: { variantId: variant.id, localStock: 10, supplierStock: 0 },
    });

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      after: { sku: product.sku, title: product.title, status: product.status },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireAdminApi("products:write");
    const body = (await req.json()) as { id?: string; status?: "DRAFT" | "ACTIVE" | "ARCHIVED"; basePrice?: string };
    if (!body.id) return NextResponse.json({ error: "Product ID required" }, { status: 422 });
    const store = await getDefaultStore();
    const before = await db.product.findUnique({ where: { id: body.id } });
    if (!before) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const updated = await db.product.update({
      where: { id: body.id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.basePrice ? { basePrice: body.basePrice } : {}),
      },
    });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: updated.id,
      before: { status: before.status, basePrice: before.basePrice.toString() },
      after: { status: updated.status, basePrice: updated.basePrice.toString() },
    });
    return NextResponse.json({ product: updated });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}
