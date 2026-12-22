import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { adminUserRoleSchema } from "@tramea/validation";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("users:manage");
    const body = await req.json();
    const parsed = adminUserRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid role assignment" }, { status: 422 });
    }
    const role = await db.role.findUnique({ where: { code: parsed.data.roleCode } });
    if (!role) return NextResponse.json({ error: "Role not found" }, { status: 404 });

    await db.userRole.deleteMany({ where: { userId: parsed.data.userId } });
    await db.userRole.create({ data: { userId: parsed.data.userId, roleId: role.id } });

    const store = await getDefaultStore();
    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "USER_ROLE_CHANGED",
      entityType: "User",
      entityId: parsed.data.userId,
      after: { roleCode: parsed.data.roleCode },
    });
    return NextResponse.json({ ok: true, roleCode: parsed.data.roleCode });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to assign role" }, { status: 500 });
  }
}
