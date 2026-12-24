import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireAdminApi("dashboard:view");
    const store = await getDefaultStore();
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();

    if (!q) {
      return NextResponse.json({
        query: "",
        products: [],
        orders: [],
        customers: [],
        categories: [],
        supplierOrders: [],
      });
    }

    const [products, orders, customers, categories, supplierOrders] = await Promise.all([
      db.product.findMany({
        where: {
          storeId: store.id,
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { sku: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
            { category: { name: { contains: q, mode: "insensitive" } } },
          ],
        },
        take: 6,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          sku: true,
          slug: true,
          status: true,
          basePrice: true,
          baseCurrency: true,
          category: { select: { name: true } },
          images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        },
      }),
      db.order.findMany({
        where: {
          storeId: store.id,
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { customerName: { contains: q, mode: "insensitive" } },
            { customerEmail: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          customerEmail: true,
          status: true,
          totalAmount: true,
          currency: true,
        },
      }),
      db.user.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          _count: { select: { orders: true } },
        },
      }),
      db.category.findMany({
        where: {
          storeId: store.id,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 4,
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          slug: true,
          _count: { select: { products: true } },
        },
      }),
      db.supplierOrder.findMany({
        where: {
          order: { storeId: store.id },
          supplierOrderNumber: { contains: q, mode: "insensitive" },
        },
        take: 4,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          supplierOrderNumber: true,
          status: true,
          orderId: true,
        },
      }),
    ]);

    return NextResponse.json({
      query: q,
      products: products.map((p) => ({
        id: p.id,
        title: p.title,
        sku: p.sku,
        slug: p.slug,
        status: p.status,
        basePrice: p.basePrice.toString(),
        currency: p.baseCurrency,
        categoryName: p.category.name,
        imageUrl: p.images[0]?.url ?? null,
      })),
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        customerEmail: o.customerEmail,
        status: o.status,
        totalAmount: o.totalAmount.toString(),
        currency: o.currency,
      })),
      customers: customers.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        orderCount: c._count.orders,
      })),
      categories: categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        productCount: cat._count.products,
      })),
      supplierOrders,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Admin search failed" }, { status: 500 });
  }
}
