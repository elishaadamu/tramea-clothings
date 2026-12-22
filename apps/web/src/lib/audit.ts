import { db } from "@tramea/database";
import { redactSecrets } from "@tramea/shared";

export async function logAuditEvent(input: {
  storeId: string;
  actorId?: string | null;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
}) {
  try {
    await db.auditLog.create({
      data: {
        storeId: input.storeId,
        actorId: input.actorId ?? null,
        actorEmail: input.actorEmail,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        before: input.before ? (redactSecrets(input.before) as object) : undefined,
        after: input.after ? (redactSecrets(input.after) as object) : undefined,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to record audit log:", err);
  }
}

export async function getDefaultStore() {
  const store = await db.store.findUnique({
    where: { slug: "tramea" },
    include: { settings: true },
  });
  if (!store) {
    throw new Error("Default store 'tramea' not found. Run `npm run db:seed` first.");
  }
  return store;
}
