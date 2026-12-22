import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { integrationCredentialSchema } from "@tramea/validation";
import { AppError, maskSecret } from "@tramea/shared";
import { decryptCredentialPayload, encryptCredentialPayload, supplierRegistry } from "@tramea/supplier-core";
import { AliExpressProvider } from "@tramea/supplier-aliexpress";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";
import { ensureSuppliersRegistered } from "@/lib/suppliers";

export async function GET() {
  try {
    await requireAdminApi("integrations:manage");
    const store = await getDefaultStore();
    const creds = await db.integrationCredential.findMany({ where: { storeId: store.id } });
    // NEVER return encryptedPayload, iv, authTag, or decrypted secrets!
    return NextResponse.json({
      integrations: creds.map((c) => ({
        id: c.id,
        providerKey: c.providerKey,
        environment: c.environment,
        keyHints: c.keyHints,
        connectionStatus: c.connectionStatus,
        permissions: c.permissions,
        lastTestedAt: c.lastTestedAt,
        lastSyncedAt: c.lastSyncedAt,
        lastError: c.lastError,
      })),
    });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to load integrations" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminApi("integrations:manage");
    ensureSuppliersRegistered();
    const body = (await req.json()) as { action?: "save" | "test"; providerKey?: string } & Record<string, unknown>;
    const store = await getDefaultStore();

    if (body.action === "test") {
      const providerKey = String(body.providerKey ?? "aliexpress");
      const rec = await db.integrationCredential.findFirst({
        where: { storeId: store.id, providerKey, environment: "SANDBOX" },
      });
      let testRes;
      if (providerKey === "aliexpress") {
        const decrypted = rec
          ? decryptCredentialPayload({ encryptedPayload: rec.encryptedPayload, iv: rec.iv, authTag: rec.authTag })
          : {};
        const ali = new AliExpressProvider(decrypted);
        testRes = await ali.testConnection();
      } else if (providerKey === "mock") {
        testRes = await supplierRegistry.get("mock").testConnection();
      } else {
        testRes = {
          ok: false,
          status: "UNCONFIGURED" as const,
          message: `Configure ${providerKey} sandbox keys in server environment variables (.env) to verify gateway connectivity.`,
        };
      }

      if (rec) {
        await db.integrationCredential.update({
          where: { id: rec.id },
          data: {
            connectionStatus: testRes.status,
            lastTestedAt: new Date(),
            lastError: testRes.ok ? null : testRes.message,
            permissions: (testRes.permissions ?? []) as object[],
          },
        });
      }
      return NextResponse.json({ result: testRes });
    }

    const parsed = integrationCredentialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid credentials" }, { status: 422 });
    }

    const payload = {
      appKey: parsed.data.appKey || undefined,
      appSecret: parsed.data.appSecret || undefined,
      accessToken: parsed.data.accessToken || undefined,
      refreshToken: parsed.data.refreshToken || undefined,
    };
    const encrypted = encryptCredentialPayload(payload);
    const keyHints = {
      appKey: maskSecret(payload.appKey),
      appSecret: maskSecret(payload.appSecret),
      accessToken: maskSecret(payload.accessToken),
      refreshToken: maskSecret(payload.refreshToken),
    };

    const nextStatus =
      parsed.data.providerKey === "aliexpress"
        ? payload.appKey && payload.appSecret
          ? "PERMISSION_PENDING"
          : "UNCONFIGURED"
        : payload.appSecret
        ? "CONNECTED"
        : "UNCONFIGURED";

    const updated = await db.integrationCredential.upsert({
      where: {
        storeId_providerKey_environment: {
          storeId: store.id,
          providerKey: parsed.data.providerKey,
          environment: parsed.data.environment,
        },
      },
      update: {
        ...encrypted,
        keyHints,
        connectionStatus: nextStatus,
      },
      create: {
        storeId: store.id,
        providerKey: parsed.data.providerKey,
        environment: parsed.data.environment,
        ...encrypted,
        keyHints,
        connectionStatus: nextStatus,
      },
    });

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "INTEGRATION_CREDENTIALS_UPDATED",
      entityType: "IntegrationCredential",
      entityId: updated.id,
      after: { providerKey: updated.providerKey, keyHints }, // Strictly masked!
    });

    return NextResponse.json({
      saved: true,
      keyHints: updated.keyHints,
      connectionStatus: updated.connectionStatus,
    });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.statusCode });
    return NextResponse.json({ error: "Failed to update integration settings" }, { status: 500 });
  }
}
