import crypto from "node:crypto";
import { AppError } from "@tramea/shared";
import type {
  SupplierCatalogProduct,
  SupplierCatalogVariant,
  SupplierConnectionTestResult,
  SupplierInventoryItem,
  SupplierOrderStatusResult,
  SupplierPlaceOrderInput,
  SupplierPlaceOrderResult,
  SupplierPricingItem,
  SupplierProvider,
  SupplierShippingOption,
  SupplierTrackingResult,
} from "@tramea/supplier-core";

/**
 * AliExpress Open Platform Adapter (PHASE 7 PLACEHOLDER — SERVER-SIDE ONLY).
 *
 * Verified documented facts from https://open.aliexpress.com/ :
 *  - Gateway uses unified Open Platform app console credentials (app_key, app_secret).
 *  - OAuth token paths documented in System Tools: /auth/token/create and /auth/token/refresh.
 *  - Dropshipping integration requires approved AE-Dropshipper and AE-Freight/Logistics permission packages.
 *  - Requests must be signed with sorted parameter HMAC (MD5 or SHA256 depending on gateway spec).
 *
 * Deliberate safety constraint:
 *  - NO undocumented or guessed product/order/tracking endpoint method names are hardcoded here.
 *  - Live ordering is additionally guarded by ENABLE_LIVE_SUPPLIER_ORDERS=true.
 */

export interface AliExpressConfig {
  appKey?: string;
  appSecret?: string;
  accessToken?: string;
  refreshToken?: string;
  callbackUrl?: string;
  signMethod?: "sha256" | "md5";
  gatewayBaseUrl?: string;
}

export const DOCUMENTED_ALIEXPRESS_OAUTH_PATHS = {
  authorizeUrl: "https://api-sg.aliexpress.com/oauth/authorize",
  restBaseUrl: "https://api-sg.aliexpress.com/rest",
  createToken: "/auth/token/create",
  refreshToken: "/auth/token/refresh",
} as const;

export const REQUIRED_ALIEXPRESS_PERMISSIONS = [
  { name: "AE-Dropshipper", description: "Dropshipping product sourcing and order APIs" },
  { name: "AE-Freight / AE-Logistics", description: "Freight options and shipment tracking lookup" },
  { name: "AE-Product Management", description: "Category attributes and SKU specs" },
] as const;

export function buildAliExpressAuthorizeUrl(params: {
  appKey: string;
  redirectUri: string;
  state: string;
  forceAuth?: boolean;
}): string {
  const url = new URL(DOCUMENTED_ALIEXPRESS_OAUTH_PATHS.authorizeUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("force_auth", String(params.forceAuth ?? true));
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("client_id", params.appKey);
  url.searchParams.set("state", params.state);
  return url.toString();
}

export interface AliExpressTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  refresh_expires_in?: number;
  account_id?: string;
  user_id?: string;
  seller_id?: string;
  code?: string;
  message?: string;
  request_id?: string;
}

/**
 * Exchanges an OAuth authorization `code` for tokens using the documented
 * AliExpress Open Platform endpoint: POST/GET https://api-sg.aliexpress.com/rest/auth/token/create
 */
export async function exchangeAliExpressAuthCode(params: {
  appKey: string;
  appSecret: string;
  code: string;
}): Promise<AliExpressTokenResponse> {
  const apiPath = DOCUMENTED_ALIEXPRESS_OAUTH_PATHS.createToken;
  const query: Record<string, string> = {
    app_key: params.appKey,
    code: params.code,
    sign_method: "sha256",
    timestamp: String(Date.now()),
  };
  const sign = signAliExpressParams(query, params.appSecret, "sha256", apiPath);
  const url = new URL(`${DOCUMENTED_ALIEXPRESS_OAUTH_PATHS.restBaseUrl}${apiPath}`);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  url.searchParams.set("sign", sign);

  const res = await fetch(url.toString(), { method: "POST" });
  const json = (await res.json()) as AliExpressTokenResponse;
  if (!res.ok || !json.access_token) {
    throw new AppError(
      "ALIEXPRESS_OAUTH_FAILED",
      json.message ?? `AliExpress token exchange failed (HTTP ${res.status}, code: ${json.code ?? "unknown"}).`,
      502
    );
  }
  return json;
}

/**
 * Refreshes an existing OAuth token via documented /auth/token/refresh.
 */
export async function refreshAliExpressToken(params: {
  appKey: string;
  appSecret: string;
  refreshToken: string;
}): Promise<AliExpressTokenResponse> {
  const apiPath = DOCUMENTED_ALIEXPRESS_OAUTH_PATHS.refreshToken;
  const query: Record<string, string> = {
    app_key: params.appKey,
    refresh_token: params.refreshToken,
    sign_method: "sha256",
    timestamp: String(Date.now()),
  };
  const sign = signAliExpressParams(query, params.appSecret, "sha256", apiPath);
  const url = new URL(`${DOCUMENTED_ALIEXPRESS_OAUTH_PATHS.restBaseUrl}${apiPath}`);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  url.searchParams.set("sign", sign);

  const res = await fetch(url.toString(), { method: "POST" });
  const json = (await res.json()) as AliExpressTokenResponse;
  if (!res.ok || !json.access_token) {
    throw new AppError(
      "ALIEXPRESS_REFRESH_FAILED",
      json.message ?? `AliExpress token refresh failed (HTTP ${res.status}).`,
      502
    );
  }
  return json;
}

/**
 * Computes sorted-parameter HMAC signature per AliExpress Open Platform gateway format.
 * Pure helper — safe to unit-test offline without making HTTP calls.
 */
export function signAliExpressParams(
  params: Record<string, string>,
  appSecret: string,
  method: "sha256" | "md5" = "sha256",
  apiPath?: string
): string {
  const sortedKeys = Object.keys(params).sort();
  let canonical = apiPath ?? "";
  for (const k of sortedKeys) {
    if (k === "sign") continue;
    canonical += `${k}${params[k]}`;
  }
  return crypto
    .createHmac(method, appSecret)
    .update(canonical, "utf8")
    .digest("hex")
    .toUpperCase();
}

export class AliExpressProvider implements SupplierProvider {
  public readonly adapterKey = "aliexpress";
  public readonly displayName = "AliExpress Open Platform (Pending Approval)";
  public readonly isDemo = false;

  private readonly config: AliExpressConfig;

  constructor(config?: AliExpressConfig) {
    this.config = {
      appKey: config?.appKey ?? process.env.ALIEXPRESS_APP_KEY,
      appSecret: config?.appSecret ?? process.env.ALIEXPRESS_APP_SECRET,
      accessToken: config?.accessToken,
      refreshToken: config?.refreshToken,
      callbackUrl: config?.callbackUrl ?? process.env.ALIEXPRESS_CALLBACK_URL,
      signMethod: config?.signMethod ?? "sha256",
      gatewayBaseUrl: config?.gatewayBaseUrl,
    };
  }

  private get hasAppCredentials(): boolean {
    return Boolean(this.config.appKey && this.config.appSecret);
  }

  private get hasAccessToken(): boolean {
    return Boolean(this.config.accessToken);
  }

  async testConnection(): Promise<SupplierConnectionTestResult> {
    if (!this.hasAppCredentials) {
      return {
        ok: false,
        status: "UNCONFIGURED",
        message:
          "AliExpress App Key and App Secret are not configured. Apply for a developer app at open.aliexpress.com and store keys server-side.",
        permissions: REQUIRED_ALIEXPRESS_PERMISSIONS.map((p) => ({
          name: p.name,
          status: "REQUIRED",
        })),
      };
    }

    if (!this.hasAccessToken) {
      return {
        ok: false,
        status: "PERMISSION_PENDING",
        message:
          "App credentials are stored (encrypted), but OAuth authorization has not been completed yet. Complete /auth/token/create and confirm AE-Dropshipper package approval before enabling live sync.",
        permissions: REQUIRED_ALIEXPRESS_PERMISSIONS.map((p) => ({
          name: p.name,
          status: "PENDING",
        })),
      };
    }

    return {
      ok: false,
      status: "PERMISSION_PENDING",
      message:
        "Credentials and token are present, but live API method bindings remain disabled until exact official AE-Dropshipper endpoint specs and account permissions are verified in the AliExpress App Console.",
      permissions: REQUIRED_ALIEXPRESS_PERMISSIONS.map((p) => ({
        name: p.name,
        status: "PENDING",
      })),
    };
  }

  private throwNotEnabled(operation: string): never {
    if (!this.hasAppCredentials) {
      throw new AppError(
        "ALIEXPRESS_NOT_CONFIGURED",
        `AliExpress "${operation}" cannot run: App Key and App Secret are not configured. Use the DEMO mock supplier provider instead.`,
        503
      );
    }
    throw new AppError(
      "ALIEXPRESS_PERMISSION_PENDING",
      `AliExpress "${operation}" is intentionally blocked until official AE-Dropshipper endpoint specifications and account authorization are verified in Phase 7.`,
      503
    );
  }

  async searchProducts(_query: string): Promise<SupplierCatalogProduct[]> {
    this.throwNotEnabled("searchProducts");
  }

  async getProduct(_externalProductIdOrUrl: string): Promise<SupplierCatalogProduct> {
    this.throwNotEnabled("getProduct");
  }

  async getProductVariants(_externalProductId: string): Promise<SupplierCatalogVariant[]> {
    this.throwNotEnabled("getProductVariants");
  }

  async getShippingOptions(_externalProductId: string, _destinationCountry: string): Promise<SupplierShippingOption[]> {
    this.throwNotEnabled("getShippingOptions");
  }

  async getInventory(_externalProductIds: string[]): Promise<SupplierInventoryItem[]> {
    this.throwNotEnabled("getInventory");
  }

  async getPricing(_externalProductIds: string[]): Promise<SupplierPricingItem[]> {
    this.throwNotEnabled("getPricing");
  }

  async placeOrder(_input: SupplierPlaceOrderInput): Promise<SupplierPlaceOrderResult> {
    if (process.env.ENABLE_LIVE_SUPPLIER_ORDERS !== "true") {
      throw new AppError(
        "LIVE_SUPPLIER_ORDERS_DISABLED",
        "Live supplier purchases are strictly disabled (ENABLE_LIVE_SUPPLIER_ORDERS=false).",
        403
      );
    }
    this.throwNotEnabled("placeOrder");
  }

  async getOrderStatus(_externalOrderId: string): Promise<SupplierOrderStatusResult> {
    this.throwNotEnabled("getOrderStatus");
  }

  async getTracking(_externalOrderId: string): Promise<SupplierTrackingResult> {
    this.throwNotEnabled("getTracking");
  }
}
