import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { productCreateSchema } from "@tramea/validation";
import { AppError, slugify } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { notifySubscribersOfNewProduct } from "@/lib/newsletter-alerts";

export async function GET() {
  try {
    await requireAdminApi("products:read");
    const store = await getDefaultStore();
    const [rawProducts, demoSupplierProductCount] = await Promise.all([
      db.product.findMany({
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            orderBy: [{ color: "asc" }, { price: "asc" }],
            include: { inventory: true, mappings: true },
          },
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

    if (product.status === "ACTIVE") {
      void notifySubscribersOfNewProduct(product.id).catch(() => {});
    }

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
    const body = (await req.json()) as {
      id?: string;
      ids?: string[];
      status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
      title?: string;
      subtitle?: string | null;
      description?: string;
      categoryId?: string;
      sizeGuideType?: string;
      basePrice?: string;
      compareAtPrice?: string | null;
      isFeatured?: boolean;
      isBestseller?: boolean;
      isNewArrival?: boolean;
      variants?: Array<{
        id: string;
        price?: string;
        compareAtPrice?: string | null;
        stock?: number;
        isActive?: boolean;
      }>;
      addImage?: { url: string; altText?: string; variantColor?: string | null; isPrimary?: boolean };
      deleteImageId?: string;
      setPrimaryImageId?: string;
      updateImage?: { id: string; variantColor?: string | null };
    };
    const store = await getDefaultStore();

    // BULK STATUS UPDATE (e.g. Publish / Move to Draft / Archive selected products)
    if (Array.isArray(body.ids)) {
      const targetStatus = body.status;
      if (targetStatus !== "ACTIVE" && targetStatus !== "DRAFT" && targetStatus !== "ARCHIVED") {
        return NextResponse.json(
          { error: "Valid target status (ACTIVE, DRAFT, or ARCHIVED) is required." },
          { status: 422 }
        );
      }

      const uniqueIds = Array.from(
        new Set(body.ids.map((v) => (typeof v === "string" ? v.trim() : "")).filter(Boolean))
      ).slice(0, 200);

      if (uniqueIds.length === 0) {
        return NextResponse.json(
          { error: "Select at least one product to update." },
          { status: 422 }
        );
      }

      const targets = await db.product.findMany({
        where: { storeId: store.id, id: { in: uniqueIds } },
        select: { id: true, status: true },
      });

      if (targets.length === 0) {
        return NextResponse.json({ error: "No matching products found." }, { status: 404 });
      }

      const toUpdateIds = targets
        .filter((p) => p.status !== targetStatus)
        .map((p) => p.id);
      const alreadyInStatusCount = targets.length - toUpdateIds.length;

      if (toUpdateIds.length > 0) {
        await db.product.updateMany({
          where: { storeId: store.id, id: { in: toUpdateIds } },
          data: { status: targetStatus },
        });
      }

      await logAuditEvent({
        storeId: store.id,
        actorId: session.userId,
        actorEmail: session.email,
        action:
          targetStatus === "ACTIVE"
            ? "PRODUCTS_BULK_PUBLISHED"
            : "PRODUCTS_BULK_STATUS_UPDATED",
        entityType: "Product",
        after: {
          requestedCount: uniqueIds.length,
          updatedCount: toUpdateIds.length,
          alreadyInStatusCount,
          status: targetStatus,
        },
      });

      if (targetStatus === "ACTIVE" && toUpdateIds.length > 0) {
        for (const productId of toUpdateIds) {
          void notifySubscribersOfNewProduct(productId).catch(() => {});
        }
      }

      return NextResponse.json({
        updatedCount: toUpdateIds.length,
        updatedIds: toUpdateIds,
        alreadyInStatusCount,
        status: targetStatus,
      });
    }

    if (!body.id) return NextResponse.json({ error: "Product ID required" }, { status: 422 });
    const before = await db.product.findUnique({
      where: { id: body.id },
      include: { variants: true, images: true },
    });
    if (!before) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const normalizeMoney = (raw: string | undefined | null): string | null => {
      if (raw === null || raw === undefined || raw.trim() === "") return null;
      const cleaned = raw.replace(/[^0-9.]/g, "");
      const num = Number(cleaned);
      if (!Number.isFinite(num) || num < 0) return null;
      return num.toFixed(2);
    };

    const updated = await db.$transaction(
      async (tx) => {
        if (body.variants && body.variants.length > 0) {
          for (const vPatch of body.variants) {
            const belongs = before.variants.some((v) => v.id === vPatch.id);
            if (!belongs) continue;
            const cleanPrice = normalizeMoney(vPatch.price);
            const cleanCompare =
              vPatch.compareAtPrice === null ? null : normalizeMoney(vPatch.compareAtPrice);
            const stockVal =
              typeof vPatch.stock === "number" && Number.isFinite(vPatch.stock)
                ? Math.max(0, Math.floor(vPatch.stock))
                : undefined;

            await tx.productVariant.update({
              where: { id: vPatch.id },
              data: {
                ...(cleanPrice ? { price: cleanPrice } : {}),
                ...(vPatch.compareAtPrice !== undefined ? { compareAtPrice: cleanCompare } : {}),
                ...(typeof vPatch.isActive === "boolean" ? { isActive: vPatch.isActive } : {}),
                ...(stockVal !== undefined
                  ? {
                      availabilityStatus:
                        stockVal === 0 ? "OUT_OF_STOCK" : stockVal <= 5 ? "LOW_STOCK" : "IN_STOCK",
                    }
                  : {}),
              },
            });

            if (stockVal !== undefined) {
              await tx.inventory.upsert({
                where: { variantId: vPatch.id },
                update: { localStock: stockVal },
                create: { variantId: vPatch.id, localStock: stockVal, supplierStock: stockVal },
              });
            }
          }
        }

        if (body.addImage?.url?.trim()) {
          const url = body.addImage.url.trim();
          if (body.addImage.isPrimary) {
            await tx.productImage.updateMany({
              where: { productId: before.id },
              data: { isPrimary: false },
            });
          }
          await tx.productImage.create({
            data: {
              productId: before.id,
              url,
              altText: body.addImage.altText?.trim() || `${before.title} image`,
              variantColor: body.addImage.variantColor?.trim() || null,
              sortOrder: body.addImage.isPrimary ? 0 : before.images.length,
              isPrimary: Boolean(body.addImage.isPrimary) || before.images.length === 0,
            },
          });
        }

        if (body.deleteImageId) {
          await tx.productImage.deleteMany({
            where: { id: body.deleteImageId, productId: before.id },
          });
        }

        if (body.setPrimaryImageId) {
          await tx.productImage.updateMany({
            where: { productId: before.id },
            data: { isPrimary: false, sortOrder: 1 },
          });
          await tx.productImage.updateMany({
            where: { id: body.setPrimaryImageId, productId: before.id },
            data: { isPrimary: true, sortOrder: 0 },
          });
        }

        if (body.updateImage?.id) {
          await tx.productImage.updateMany({
            where: { id: body.updateImage.id, productId: before.id },
            data: { variantColor: body.updateImage.variantColor?.trim() || null },
          });
        }

        let computedBasePrice = normalizeMoney(body.basePrice);
        if (body.variants && body.variants.length > 0 && !computedBasePrice) {
          const refreshed = await tx.productVariant.findMany({
            where: { productId: before.id, isActive: true },
            select: { price: true },
          });
          const nums = refreshed.map((r) => Number(r.price)).filter((n) => n > 0);
          if (nums.length > 0) {
            computedBasePrice = Math.min(...nums).toFixed(2);
          }
        }

        const cleanCompareAt =
          body.compareAtPrice === null ? null : normalizeMoney(body.compareAtPrice);

        return tx.product.update({
          where: { id: before.id },
          data: {
            ...(body.status ? { status: body.status } : {}),
            ...(body.title?.trim() ? { title: body.title.trim() } : {}),
            ...(body.subtitle !== undefined ? { subtitle: body.subtitle?.trim() || null } : {}),
            ...(body.description?.trim() ? { description: body.description.trim() } : {}),
            ...(body.categoryId ? { categoryId: body.categoryId } : {}),
            ...(body.sizeGuideType ? { sizeGuideType: body.sizeGuideType } : {}),
            ...(computedBasePrice ? { basePrice: computedBasePrice } : {}),
            ...(body.compareAtPrice !== undefined ? { compareAtPrice: cleanCompareAt } : {}),
            ...(typeof body.isFeatured === "boolean" ? { isFeatured: body.isFeatured } : {}),
            ...(typeof body.isBestseller === "boolean" ? { isBestseller: body.isBestseller } : {}),
            ...(typeof body.isNewArrival === "boolean" ? { isNewArrival: body.isNewArrival } : {}),
          },
          include: {
            category: true,
            images: { orderBy: { sortOrder: "asc" } },
            variants: { orderBy: [{ color: "asc" }, { price: "asc" }], include: { inventory: true } },
          },
        });
      },
      { maxWait: 10000, timeout: 25000 }
    );

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: updated.id,
      before: {
        status: before.status,
        basePrice: before.basePrice.toString(),
        isFeatured: before.isFeatured,
        isBestseller: before.isBestseller,
        isNewArrival: before.isNewArrival,
      },
      after: {
        status: updated.status,
        basePrice: updated.basePrice.toString(),
        isFeatured: updated.isFeatured,
        isBestseller: updated.isBestseller,
        isNewArrival: updated.isNewArrival,
      },
    });

    if (before.status !== "ACTIVE" && updated.status === "ACTIVE") {
      void notifySubscribersOfNewProduct(updated.id).catch(() => {});
    }

    return NextResponse.json({ product: updated });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product" },
      { status: 500 }
    );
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
      ids?: string[];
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

    // BULK DELETE SELECTED: Remove specific products by ID (never deletes live customer orders)
    if (Array.isArray(body.ids)) {
      const uniqueIds = Array.from(
        new Set(body.ids.map((v) => (typeof v === "string" ? v.trim() : "")).filter(Boolean))
      ).slice(0, 200);

      if (uniqueIds.length === 0) {
        return NextResponse.json({ error: "Select at least one product to delete." }, { status: 422 });
      }

      const targets = await db.product.findMany({
        where: { storeId: store.id, id: { in: uniqueIds } },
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
      const affectedDemoOrderIds = new Set<string>();

      for (const p of targets) {
        const hasLiveOrder = p.orderItems.some((oi) => !oi.order.isDemo);
        const demoItems = p.orderItems.filter((oi) => oi.order.isDemo);
        if (hasLiveOrder) {
          skippedProducts.push({
            id: p.id,
            sku: p.sku,
            title: p.title,
            reason: "Linked to a live customer order",
          });
          continue;
        }
        if (demoItems.length > 0 && !body.forceDemoOrders) {
          skippedProducts.push({
            id: p.id,
            sku: p.sku,
            title: p.title,
            reason: "Linked to a demo order",
          });
          continue;
        }
        for (const oi of demoItems) affectedDemoOrderIds.add(oi.orderId);
        deletableIds.push(p.id);
      }

      const deletedDemoOrders = await db.$transaction(
        async (tx) => {
          let removedOrders = 0;
          if (deletableIds.length > 0) {
            if (affectedDemoOrderIds.size > 0) {
              const orderIds = Array.from(affectedDemoOrderIds);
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
                  orderId: { in: orderIds },
                  items: { none: {} },
                },
              });
              const delOrders = await tx.order.deleteMany({
                where: {
                  id: { in: orderIds },
                  isDemo: true,
                  items: { none: {} },
                },
              });
              removedOrders = delOrders.count;
            }

            await tx.product.deleteMany({
              where: {
                storeId: store.id,
                id: { in: deletableIds },
              },
            });
          }
          return removedOrders;
        },
        { maxWait: 10000, timeout: 30000 }
      );

      await logAuditEvent({
        storeId: store.id,
        actorId: session.userId,
        actorEmail: session.email,
        action: "PRODUCTS_BULK_DELETED",
        entityType: "Product",
        after: {
          requestedCount: uniqueIds.length,
          deletedProducts: deletableIds.length,
          deletedDemoOrders,
          skippedCount: skippedProducts.length,
        },
      });

      return NextResponse.json({
        deletedProducts: deletableIds.length,
        deletedIds: deletableIds,
        deletedDemoOrders,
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
