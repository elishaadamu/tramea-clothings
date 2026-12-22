import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { productCreateSchema } from "@tramea/validation";
import { AppError, slugify } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function GET() {
  try {
    await requireAdminApi("products:read");
    const store = await getDefaultStore();
    const [rawProducts, demoSupplierProductCount] = await Promise.all([
      db.product.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
          variants: { include: { inventory: true, mappings: true } },
          orderItems: { select: { orderId: true, order: { select: { isDemo: true } } } },
        },
      }),
      db.supplierProduct.count({
        where: { supplier: { storeId: store.id, isDemo: true } },
      }),
    ]);

    const products = rawProducts.map(({ orderItems, ...rest }) => {
      const liveOrderIds = new Set<string>();
      const demoOrderIds = new Set<string>();
      for (const oi of orderItems) {
        if (oi.order.isDemo) demoOrderIds.add(oi.orderId);
        else liveOrderIds.add(oi.orderId);
      }
      return {
        ...rest,
        liveOrderCount: liveOrderIds.size,
        demoOrderCount: demoOrderIds.size,
      };
    });

    return NextResponse.json({ products, demoSupplierProductCount });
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

export async function DELETE(req: Request) {
  try {
    const session = await requireAdminApi("products:write");
    const store = await getDefaultStore();
    const url = new URL(req.url);
    const queryId = url.searchParams.get("id");

    let body: {
      id?: string;
      deleteDemo?: boolean;
      forceDemoOrders?: boolean;
      includeDemoSupplierProducts?: boolean;
    } = {};
    try {
      const text = await req.text();
      if (text.trim()) {
        body = JSON.parse(text) as typeof body;
      }
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
    }

    // BULK DELETE: Remove all demo/mockup products (never deletes live products or live customer orders)
    if (body.deleteDemo === true) {
      const includeDemoSupplierProducts = body.includeDemoSupplierProducts !== false;
      const demoProducts = await db.product.findMany({
        where: { storeId: store.id, isDemo: true },
        select: {
          id: true,
          sku: true,
          title: true,
          orderItems: {
            select: {
              orderId: true,
              order: { select: { isDemo: true } },
            },
          },
        },
      });

      const deletableIds: string[] = [];
      const skippedProducts: Array<{ id: string; sku: string; title: string; reason: string }> = [];

      for (const p of demoProducts) {
        const hasLiveOrder = p.orderItems.some((oi) => !oi.order.isDemo);
        if (hasLiveOrder) {
          skippedProducts.push({
            id: p.id,
            sku: p.sku,
            title: p.title,
            reason: "Linked to a live (non-demo) customer order",
          });
        } else {
          deletableIds.push(p.id);
        }
      }

      const result = await db.$transaction(
        async (tx) => {
          let deletedDemoOrders = 0;
          let deletedDemoSupplierProducts = 0;

          if (deletableIds.length > 0) {
            await tx.supplierOrderItem.deleteMany({
              where: {
                orderItem: {
                  productId: { in: deletableIds },
                  order: { isDemo: true },
                },
              },
            });

            await tx.orderItem.deleteMany({
              where: {
                productId: { in: deletableIds },
                order: { isDemo: true },
              },
            });

            await tx.supplierOrder.deleteMany({
              where: {
                order: { storeId: store.id, isDemo: true },
                items: { none: {} },
              },
            });

            const delOrders = await tx.order.deleteMany({
              where: {
                storeId: store.id,
                isDemo: true,
                items: { none: {} },
              },
            });
            deletedDemoOrders = delOrders.count;

            await tx.product.deleteMany({
              where: {
                storeId: store.id,
                id: { in: deletableIds },
              },
            });
          }

          if (includeDemoSupplierProducts) {
            const delSup = await tx.supplierProduct.deleteMany({
              where: {
                supplier: { storeId: store.id, isDemo: true },
                importedProductId: null,
              },
            });
            deletedDemoSupplierProducts = delSup.count;
          }

          return {
            deletedProducts: deletableIds.length,
            deletedDemoOrders,
            deletedDemoSupplierProducts,
          };
        },
        { maxWait: 10000, timeout: 30000 }
      );

      await logAuditEvent({
        storeId: store.id,
        actorId: session.userId,
        actorEmail: session.email,
        action: "DEMO_PRODUCTS_BULK_DELETED",
        entityType: "Product",
        after: {
          ...result,
          skippedLiveReferenced: skippedProducts.length,
        },
      });

      return NextResponse.json({
        ...result,
        skippedProducts,
      });
    }

    // SINGLE DELETE
    const productId = body.id ?? queryId;
    if (!productId) {
      return NextResponse.json({ error: "Product ID required" }, { status: 422 });
    }

    const target = await db.product.findFirst({
      where: { id: productId, storeId: store.id },
      select: {
        id: true,
        sku: true,
        title: true,
        isDemo: true,
        orderItems: {
          select: {
            orderId: true,
            order: { select: { isDemo: true } },
          },
        },
      },
    });
    if (!target) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const liveOrderIds = new Set<string>();
    const demoOrderIds = new Set<string>();
    for (const oi of target.orderItems) {
      if (oi.order.isDemo) demoOrderIds.add(oi.orderId);
      else liveOrderIds.add(oi.orderId);
    }

    if (liveOrderIds.size > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete "${target.title}" because it appears in ${liveOrderIds.size} live customer order${liveOrderIds.size === 1 ? "" : "s"}. Archive it instead to preserve order history.`,
          code: "HAS_LIVE_ORDERS",
          liveOrderCount: liveOrderIds.size,
        },
        { status: 409 }
      );
    }

    if (demoOrderIds.size > 0 && !body.forceDemoOrders) {
      return NextResponse.json(
        {
          error: `"${target.title}" appears in ${demoOrderIds.size} demo order${demoOrderIds.size === 1 ? "" : "s"}. Confirm removing those demo order items to delete it.`,
          code: "HAS_DEMO_ORDERS",
          demoOrderCount: demoOrderIds.size,
        },
        { status: 409 }
      );
    }

    const deletedDemoOrders = await db.$transaction(
      async (tx) => {
        let removedOrders = 0;
        if (demoOrderIds.size > 0) {
          const affectedIds = Array.from(demoOrderIds);
          await tx.supplierOrderItem.deleteMany({
            where: {
              orderItem: {
                productId: target.id,
                order: { isDemo: true },
              },
            },
          });
          await tx.orderItem.deleteMany({
            where: {
              productId: target.id,
              order: { isDemo: true },
            },
          });
          await tx.supplierOrder.deleteMany({
            where: {
              orderId: { in: affectedIds },
              items: { none: {} },
            },
          });
          const res = await tx.order.deleteMany({
            where: {
              id: { in: affectedIds },
              isDemo: true,
              items: { none: {} },
            },
          });
          removedOrders = res.count;
        }
        await tx.product.delete({ where: { id: target.id } });
        return removedOrders;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "PRODUCT_DELETED",
      entityType: "Product",
      entityId: target.id,
      before: { sku: target.sku, title: target.title, isDemo: target.isDemo },
      after: { deletedDemoOrders },
    });

    return NextResponse.json({
      deleted: true,
      id: target.id,
      deletedDemoOrders,
    });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete product" },
      { status: 500 }
    );
  }
}
