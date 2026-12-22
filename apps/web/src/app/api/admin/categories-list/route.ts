import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { requireAdminApi } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdminApi("products:read");
    const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" } });
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
