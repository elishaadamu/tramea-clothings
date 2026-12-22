import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { requireAdminApi } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdminApi("supplier_orders:read");
    const supplierOrders = await db.supplierOrder.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        order: { select: { id: true, orderNumber: true, customerName: true, status: true } },
        supplier: { select: { name: true, code: true } },
        shipment: { select: { trackingNumber: true, status: true } },
      },
    });
    return NextResponse.json({ supplierOrders });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
