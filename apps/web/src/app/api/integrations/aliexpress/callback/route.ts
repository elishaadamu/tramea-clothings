import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { maskSecret } from "@tramea/shared";
import { decryptCredentialPayload, encryptCredentialPayload } from "@tramea/supplier-core";
import { exchangeAliExpressAuthCode } from "@tramea/supplier-aliexpress";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore, logAuditEvent } from "@/lib/audit";

const OAUTH_STATE_COOKIE = "tramea_ae_oauth_state";

function safeCompare(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export async function GET(req: Request) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;
  const redirectBack = (params: Record<string, string>) => {
    const dest = new URL("/admin/integrations", baseUrl);
    for (const [k, v] of Object.entries(params)) dest.searchParams.set(k, v);
    const res = NextResponse.redirect(dest.toString());
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  };

  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code")?.trim();
    const state = url.searchParams.get("state")?.trim();
    const errorParam = url.searchParams.get("error_description") ?? url.searchParams.get("error");

    // Lightweight URL availability ping (e.g. AliExpress console verifier with no OAuth code/error)
    if (!code && !errorParam) {
      return NextResponse.json(
        { success: true, code: 200, message: "success" },
        { status: 200 }
      );
    }

    const session = await requireAdminApi("integrations:manage");

    if (errorParam) {
      return redirectBack({ aliexpress: "error", reason: errorParam.slice(0, 120) });
    }
    if (!code) {
      return redirectBack({ aliexpress: "error", reason: "Missing OAuth authorization code" });
    }

    const cookieStore = await cookies();
    const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
    if (!expectedState || !state || !safeCompare(expectedState, state)) {
      return redirectBack({ aliexpress: "error", reason: "Invalid or expired OAuth state token" });
    }

    const store = await getDefaultStore();
    const rec = await db.integrationCredential.findUnique({
      where: {
        storeId_providerKey_environment: {
          storeId: store.id,
          providerKey: "aliexpress",
          environment: "SANDBOX",
        },
      },
    });
    const existing = rec
      ? decryptCredentialPayload({
          encryptedPayload: rec.encryptedPayload,
          iv: rec.iv,
          authTag: rec.authTag,
        })
      : {};

    const appKey = existing.appKey ?? process.env.ALIEXPRESS_APP_KEY;
    const appSecret = existing.appSecret ?? process.env.ALIEXPRESS_APP_SECRET;
    if (!appKey || !appSecret) {
      return redirectBack({ aliexpress: "error", reason: "Missing ALIEXPRESS_APP_KEY or ALIEXPRESS_APP_SECRET on server" });
    }

    const tokenRes = await exchangeAliExpressAuthCode({ appKey, appSecret, code });
    const mergedPayload = {
      appKey,
      appSecret,
      accessToken: tokenRes.access_token,
      refreshToken: tokenRes.refresh_token,
    };
    const encrypted = encryptCredentialPayload(mergedPayload);
    const keyHints = {
      appKey: maskSecret(mergedPayload.appKey),
      appSecret: maskSecret(mergedPayload.appSecret),
      accessToken: maskSecret(mergedPayload.accessToken),
      refreshToken: maskSecret(mergedPayload.refreshToken),
    };

    const updated = await db.integrationCredential.upsert({
      where: {
        storeId_providerKey_environment: {
          storeId: store.id,
          providerKey: "aliexpress",
          environment: "SANDBOX",
        },
      },
      update: {
        ...encrypted,
        keyHints,
        connectionStatus: "PERMISSION_PENDING",
        lastTestedAt: new Date(),
        lastError:
          "OAuth token stored (encrypted). Live product/order calls remain gated until AE-Dropshipper endpoint specs are verified.",
      },
      create: {
        storeId: store.id,
        providerKey: "aliexpress",
        environment: "SANDBOX",
        ...encrypted,
        keyHints,
        connectionStatus: "PERMISSION_PENDING",
        lastTestedAt: new Date(),
        lastError:
          "OAuth token stored (encrypted). Live product/order calls remain gated until AE-Dropshipper endpoint specs are verified.",
      },
    });

    await logAuditEvent({
      storeId: store.id,
      actorId: session.userId,
      actorEmail: session.email,
      action: "ALIEXPRESS_OAUTH_AUTHORIZED",
      entityType: "IntegrationCredential",
      entityId: updated.id,
      after: { providerKey: "aliexpress", keyHints },
    });

    return redirectBack({ aliexpress: "authorized" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "OAuth callback failed";
    return redirectBack({ aliexpress: "error", reason: msg.slice(0, 140) });
  }
}

/**
 * AliExpress console callback availability probe (POST ping expecting fast 200 OK).
 * Does NOT alter orders, tokens, or credentials.
 */
export async function POST() {
  return NextResponse.json(
    { success: true, code: 200, message: "success" },
    { status: 200 }
  );
}
