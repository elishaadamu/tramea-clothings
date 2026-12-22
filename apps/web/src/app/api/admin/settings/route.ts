import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { storeSettingsSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function GET() {
  try {
    await requireAdminApi("settings:manage");
    const store = await getDefaultStore();
    const settings = await db.storeSettings.findUnique({ where: { storeId: store.id } });
    return NextResponse.json({ settings });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load store settings" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("settings:manage");
    const body = await req.json();
    const parsed = storeSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid settings" }, { status: 422 });
    }
    const store = await getDefaultStore();
    const updated = await db.storeSettings.upsert({
      where: { storeId: store.id },
      update: parsed.data,
      create: { storeId: store.id, ...parsed.data },
    });
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "STORE_SETTINGS_UPDATED",
      entityType: "StoreSettings",
      entityId: updated.id,
      after: parsed.data,
    });
    return NextResponse.json({ settings: updated });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to update store settings" }, { status: 500 });
  }
}
