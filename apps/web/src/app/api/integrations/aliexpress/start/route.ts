import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { decryptCredentialPayload } from "@tramea/supplier-core";
import { buildAliExpressAuthorizeUrl } from "@tramea/supplier-aliexpress";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { getDefaultStore } from "@/lib/audit";

export const OAUTH_STATE_COOKIE = "tramea_ae_oauth_state";

export async function GET() {
  try {
    await requireAdminApi("integrations:manage");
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
    const saved = rec
      ? decryptCredentialPayload({
          encryptedPayload: rec.encryptedPayload,
          iv: rec.iv,
          authTag: rec.authTag,
        })
      : {};
    const appKey = saved.appKey ?? process.env.ALIEXPRESS_APP_KEY;
    if (!appKey) {
      return NextResponse.json(
        { error: "Configure ALIEXPRESS_APP_KEY first (in env or Integration Settings)." },
        { status: 400 }
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const redirectUri =
      process.env.ALIEXPRESS_CALLBACK_URL ?? `${baseUrl}/api/integrations/aliexpress/callback`;
    const state = crypto.randomBytes(24).toString("hex");
    const authUrl = buildAliExpressAuthorizeUrl({
      appKey,
      redirectUri,
      state,
      forceAuth: true,
    });

    const res = NextResponse.redirect(authUrl);
    res.cookies.set(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/integrations/aliexpress",
      maxAge: 600,
    });
    return res;
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not start AliExpress OAuth" },
      { status: 500 }
    );
  }
}
