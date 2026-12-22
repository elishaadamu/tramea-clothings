import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { getQueueMode } from "@/lib/suppliers";

export async function GET() {
  try {
    const productCount = await db.product.count();
    return NextResponse.json({
      status: "ok",
      database: "connected",
      productCount,
      queueMode: getQueueMode(),
      livePaymentsEnabled: process.env.ENABLE_LIVE_PAYMENTS === "true",
      liveSupplierOrdersEnabled: process.env.ENABLE_LIVE_SUPPLIER_ORDERS === "true",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        error: err instanceof Error ? err.message : "Database check failed",
      },
      { status: 503 }
    );
  }
}
