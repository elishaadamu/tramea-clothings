import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore } from "@/lib/audit";
import { ensureCoreCategories } from "@/lib/core-categories";

export async function GET() {
  try {
    await requireAdminApi("products:read");
    const store = await getDefaultStore();
    await ensureCoreCategories(store.id);
    const categories = await db.category.findMany({
      where: { storeId: store.id },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
