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
 * AliExpress Open Platform Dropshipper Adapter (`AliExpress-dropship` Active).
 *
 * Verified documented endpoints on https://openservice.aliexpress.com :
 *  - OAuth authorize:  https://api-sg.aliexpress.com/oauth/authorize
 *  - Token create:     https://api-sg.aliexpress.com/rest/auth/token/create
 *  - Token refresh:    https://api-sg.aliexpress.com/rest/auth/token/refresh
 *  - Business gateway: https://api-sg.aliexpress.com/sync
 *    - Read-only methods implemented here:
 *      - aliexpress.ds.product.get
 *      - aliexpress.ds.text.search
 *
 * Safety invariant:
 *  - Live order placement (`placeOrder`) remains strictly gated behind ENABLE_LIVE_SUPPLIER_ORDERS=true.
 */

export interface AliExpressConfig {
  appKey?: string;
  appSecret?: string;
  accessToken?: string;
  refreshToken?: string;
  callbackUrl?: string;
  signMethod?: "sha256" | "md5";
  gatewayBaseUrl?: string;
  shipToCountry?: string;
  targetCurrency?: string;
  targetLanguage?: string;
}

export const DOCUMENTED_ALIEXPRESS_OAUTH_PATHS = {
  authorizeUrl: "https://api-sg.aliexpress.com/oauth/authorize",
  restBaseUrl: "https://api-sg.aliexpress.com/rest",
  syncGatewayUrl: "https://api-sg.aliexpress.com/sync",
  createToken: "/auth/token/create",
  refreshToken: "/auth/token/refresh",
} as const;

export const REQUIRED_ALIEXPRESS_PERMISSIONS = [
  { name: "System Tool", description: "OAuth token creation and refresh" },
  { name: "AliExpress-dropship", description: "Dropshipping product search, details, stock & pricing" },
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

export function extractAliExpressProductId(input: string): string {
  const raw = input.trim();
  if (/^\d{6,}$/.test(raw)) return raw;
  const itemMatch = raw.match(/\/item\/(\d{6,})(?:\.html)?/i);
  if (itemMatch?.[1]) return itemMatch[1];
  const paramMatch = raw.match(/[?&]productId=(\d{6,})/i);
  if (paramMatch?.[1]) return paramMatch[1];
  throw new AppError(
    "INVALID_ALIEXPRESS_URL",
    `Could not extract an AliExpress product ID from "${raw}". Paste a full URL like https://www.aliexpress.com/item/1005001234567890.html or a numeric product ID.`,
    422
  );
}

/**
 * Computes sorted-parameter HMAC signature per AliExpress Open Platform IOP/TOP gateway format.
 *  - For System/REST paths (`/auth/token/create`): pass `apiPath` to prepend it.
 *  - For `/sync` business calls: omit `apiPath` (empty prefix).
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

function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function inferCategoryHint(title: string): SupplierCatalogProduct["categoryHint"] {
  const t = title.toLowerCase();
  if (/(wig|lace front|hair bundle|human hair|closure|frontal|extension|ponytail)/.test(t)) {
    return "hair-extensions";
  }
  if (/(lingerie|bra|bralette|panty|panties|brief|chemise|slip|bodysuit|underwear|robe|corset|shapewear)/.test(t)) {
    return "lingerie-underwear";
  }
  if (/\b(earrings?|necklaces?|bracelets?|bangles?|cuffs?|rings?|signets?|chokers?|anklets?|pendants?|brooch(?:es)?|lockets?|jewelry|jewellery|studs?|hoops?)\b/.test(t) && !/\b(keyring|keychain|napkin ring|curtain ring|spring ring)\b/.test(t)) {
    return "jewelry";
  }
  if (/(scarf|scarves|hair claw|clip|bonnet|headband|bag|handbag|clutch|purse|wallet|belt|sunglass|watch|hairpin|hair stick)/.test(t)) {
    return "accessories";
  }
  return "womens-clothing";
}

function normalizeImageUrl(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (s.startsWith("//")) return `https:${s}`;
  if (s.startsWith("http://")) return `https://${s.slice(7)}`;
  if (s.startsWith("https://")) return s;
  return null;
}

function safePositiveInt(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const cleaned = String(value).replace(/[^0-9]/g, "");
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : undefined;
}

function safeRating(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const raw = String(value).trim();
  const num = Number(raw.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(num) || num <= 0) return undefined;
  // AliExpress sometimes returns percentage like "96.4%" instead of 5-star scale
  if (raw.includes("%") || num > 5) {
    return `${Math.min(100, num).toFixed(1)}%`;
  }
  return num.toFixed(1);
}

function safeMoney(value: unknown, fallback = "0.00"): string {
  const num = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num.toFixed(2);
}

/**
 * Parses both IOP `*_dto` and standard `aliexpress_ds_product_get_response` shapes.
 */
export function normalizeAliExpressProductResponse(
  rawJson: Record<string, unknown>,
  fallbackProductId: string,
  currency = "USD"
): SupplierCatalogProduct {
  const resp =
    (rawJson.aliexpress_ds_product_get_response as Record<string, unknown> | undefined) ??
    (rawJson as Record<string, unknown>);
  const respResult =
    (resp.resp_result as Record<string, unknown> | undefined) ??
    (resp.rsp_result as Record<string, unknown> | undefined) ??
    resp;
  const result =
    (respResult.result as Record<string, unknown> | undefined) ??
    (resp.result as Record<string, unknown> | undefined) ??
    (rawJson.ae_item_base_info_dto ? rawJson : undefined) ??
    (resp.ae_item_base_info_dto ? resp : undefined);

  if (!result || typeof result !== "object") {
    const errResp = rawJson.error_response as Record<string, unknown> | undefined;
    const snippet = JSON.stringify(rawJson).slice(0, 420);
    const msg = String(
      errResp?.sub_msg ??
        errResp?.msg ??
        respResult?.resp_msg ??
        respResult?.rsp_msg ??
        resp?.msg ??
        "Product data missing from AliExpress response."
    );
    throw new AppError(
      "ALIEXPRESS_PRODUCT_PARSE_FAILED",
      `${msg} | keys=[${Object.keys(rawJson).join(",")}] | raw=${snippet}`,
      502
    );
  }

  const baseInfo = (result.ae_item_base_info_dto as Record<string, unknown> | undefined) ?? result;
  const productId = String(baseInfo.product_id ?? result.product_id ?? fallbackProductId);
  const title = String(baseInfo.subject ?? baseInfo.product_title ?? result.product_title ?? `AliExpress Item ${productId}`);
  const detailHtml = String(baseInfo.detail ?? baseInfo.mobile_detail ?? "");
  const plainDesc = detailHtml
    ? detailHtml
        .replace(/<[^>]+>/g, " ")
        .replace(/\b(ali\s*express|aliexpress)\b/gi, "")
        .replace(/\b(place\s+of\s+origin|country\s+of\s+origin|origin)\s*[:\-]\s*mainland\s+china\.?/gi, "")
        .replace(/\bmainland\s+china\b/gi, "")
        .replace(/\bcn\s*\(\s*origin\s*\)/gi, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1200)
    : "";

  // Images can be semicolon-separated string (`image_urls`) or string[]
  const multi =
    (result.ae_multimedia_info_dto as Record<string, unknown> | undefined) ??
    (result.ae_multimedia_info as Record<string, unknown> | undefined);
  const rawImgUrls = multi?.image_urls;
  const images: string[] = (
    Array.isArray(rawImgUrls)
      ? rawImgUrls
      : typeof rawImgUrls === "string"
      ? rawImgUrls.split(";")
      : []
  )
    .map((u) => normalizeImageUrl(u))
    .filter((u): u is string => Boolean(u));

  // Videos: `ae_multimedia_info_dto.ae_video_dtos.ae_video_d_t_o` (array or single object)
  const videoRoot =
    (multi?.ae_video_dtos as Record<string, unknown> | undefined) ??
    (multi?.ae_video_list as Record<string, unknown> | undefined) ??
    (result.ae_video_dtos as Record<string, unknown> | undefined);
  const rawVideos = asArray(
    (videoRoot?.ae_video_d_t_o as Record<string, unknown>[] | undefined) ??
      (videoRoot?.ae_video_dto as Record<string, unknown>[] | undefined) ??
      (Array.isArray(videoRoot) ? (videoRoot as Record<string, unknown>[]) : [])
  );
  const seenVideoUrls = new Set<string>();
  const videos: Array<{ url: string; posterUrl?: string | null }> = [];
  for (const v of rawVideos) {
    const rawUrl = String(v.video_url ?? v.media_url ?? v.url ?? "").trim();
    if (!rawUrl) continue;
    const normalized = rawUrl.startsWith("//")
      ? `https:${rawUrl}`
      : rawUrl.replace(/^http:\/\//i, "https://");
    if (!/^https:\/\//i.test(normalized) || seenVideoUrls.has(normalized)) continue;
    seenVideoUrls.add(normalized);
    const posterRaw = v.poster_url ?? v.cover_url ?? v.thumbnail_url ?? null;
    const posterUrl = posterRaw ? normalizeImageUrl(posterRaw) : null;
    videos.push({ url: normalized, posterUrl });
  }

  // Specs
  const propsRoot = result.ae_item_properties as Record<string, unknown> | undefined;
  const propsList = asArray(
    (propsRoot?.ae_item_property as Record<string, unknown>[] | undefined) ??
      (Array.isArray(result.ae_item_properties) ? (result.ae_item_properties as Record<string, unknown>[]) : [])
  );
  const specifications: Record<string, string> = {};
  for (const prop of propsList.slice(0, 10)) {
    const k = String(prop.attr_name ?? "").trim();
    const v = String(prop.attr_value ?? "").trim();
    if (
      k &&
      v &&
      !/aliexpress/i.test(k) &&
      !/aliexpress/i.test(v) &&
      !/origin/i.test(k) &&
      !/mainland\s+china|cn\s*\(\s*origin\s*\)/i.test(v)
    ) {
      specifications[k] = v;
    }
  }

  // SKUs / Variants
  const skuRoot =
    (result.ae_item_sku_info_dtos as Record<string, unknown> | undefined) ??
    (result.ae_item_sku_info_list as Record<string, unknown> | undefined);
  const skuItems = asArray(
    (skuRoot?.ae_item_sku_info_d_t_o as Record<string, unknown>[] | undefined) ??
      (skuRoot?.ae_item_sku_info as Record<string, unknown>[] | undefined) ??
      (Array.isArray(skuRoot) ? (skuRoot as Record<string, unknown>[]) : [])
  );

  const variants: SupplierCatalogVariant[] = skuItems.map((s, idx) => {
    const skuId = String(s.sku_id ?? s.id ?? `${productId}-${idx + 1}`);
    const price = safeMoney(s.offer_sale_price ?? s.sku_price ?? s.ipm_sku_price, "0.00");
    const stockRaw = s.sku_available_stock ?? s.s_k_u_available_stock ?? (s.sku_stock === false ? 0 : 10);
    const stockQty = Math.max(0, Number.isFinite(Number(stockRaw)) ? Math.floor(Number(stockRaw)) : 10);

    const propContainer =
      (s.ae_sku_property_dtos as Record<string, unknown> | undefined) ??
      (s.sku_property_list as Record<string, unknown> | undefined);
    const skuProps = asArray(
      (propContainer?.ae_sku_property_d_t_o as Record<string, unknown>[] | undefined) ??
        (propContainer?.sku_property as Record<string, unknown>[] | undefined) ??
        []
    );

    const attributes: SupplierCatalogVariant["attributes"] = {};
    let variantImageUrl: string | undefined;
    for (const sp of skuProps) {
      const name = String(sp.sku_property_name ?? "").toLowerCase();
      const val = String(sp.property_value_definition_name ?? sp.sku_property_value ?? "").trim();
      const maybeImg = normalizeImageUrl(sp.sku_image);
      if (maybeImg && !variantImageUrl) variantImageUrl = maybeImg;
      if (!val) continue;
      if (name.includes("color") || name.includes("colour")) attributes.color = val;
      else if (name.includes("length") || name.includes("stretched")) attributes.length = val;
      else if (name.includes("size")) attributes.size = val;
      else if (!attributes.style) attributes.style = val;
    }

    return {
      externalVariantId: skuId,
      sku: String(s.sku_code ?? `AE-${productId.slice(-6)}-${skuId.slice(-5)}`),
      attributes,
      ...(variantImageUrl ? { imageUrl: variantImageUrl } : {}),
      costPrice: price,
      shippingCost: "0.00",
      currency: String(s.currency_code ?? currency),
      stockQuantity: stockQty,
      isAvailable: stockQty > 0 && s.sku_stock !== false,
    };
  });

  const nonZeroPrices = variants.map((v) => Number(v.costPrice)).filter((n) => n > 0);
  const baseCost = nonZeroPrices.length > 0 ? Math.min(...nonZeroPrices).toFixed(2) : "0.00";
  const rating = safeRating(
    baseInfo.avg_evaluation_rating ?? result.avg_evaluation_rating ?? baseInfo.evaluate_rate
  );
  const reviewCount = safePositiveInt(
    baseInfo.evaluation_count ?? result.evaluation_count
  );
  const orderCount = safePositiveInt(
    baseInfo.order_count ?? result.order_count ?? baseInfo.total_orders ?? baseInfo.lastest_volume
  );

  return {
    externalProductId: productId,
    sourceUrl: String(baseInfo.product_url ?? `https://www.aliexpress.com/item/${productId}.html`),
    title,
    subtitle: "",
    description: plainDesc,
    categoryHint: inferCategoryHint(title),
    images,
    ...(videos.length > 0 ? { videos } : {}),
    currency,
    baseCost,
    shippingCost: "0.00",
    ...(rating ? { rating } : {}),
    ...(reviewCount !== undefined ? { reviewCount } : {}),
    ...(orderCount !== undefined ? { orderCount } : {}),
    shippingOptions: [
      {
        code: "AE-STD",
        name: "AliExpress Standard (freight quote verified at checkout/freight API)",
        cost: "0.00",
        currency,
        minDays: 7,
        maxDays: 20,
        trackingAvailable: true,
      },
    ],
    specifications,
    variants:
      variants.length > 0
        ? variants
        : [
            {
              externalVariantId: `${productId}-DEFAULT`,
              sku: `AE-${productId.slice(-8)}-DEF`,
              attributes: { size: "Standard" },
              costPrice: baseCost,
              shippingCost: "0.00",
              currency,
              stockQuantity: 10,
              isAvailable: true,
            },
          ],
    isDemo: false,
  };
}

export interface AliExpressSearchMetaResult {
  products: SupplierCatalogProduct[];
  totalCount: number | null;
  page: number;
  pageSize: number;
  hasMore: boolean;
  querySent: string;
  sortSent: string;
  rawKeys: string[];
  rawSnippet?: string;
}

export function normalizeAliExpressSearchPayload(
  rawJson: Record<string, unknown>,
  currency = "USD"
): { products: SupplierCatalogProduct[]; totalCount: number | null } {
  const resp =
    (rawJson.aliexpress_ds_text_search_response as Record<string, unknown> | undefined) ??
    (rawJson as Record<string, unknown>);
  const respResult =
    (resp.resp_result as Record<string, unknown> | undefined) ??
    (resp.rsp_result as Record<string, unknown> | undefined) ??
    resp;
  const data =
    (respResult.result as Record<string, unknown> | undefined) ??
    (resp.result as Record<string, unknown> | undefined) ??
    (resp.data as Record<string, unknown> | undefined) ??
    respResult;
  const productsRoot =
    (data?.products as Record<string, unknown> | Record<string, unknown>[] | undefined) ?? undefined;
  const items = Array.isArray(productsRoot)
    ? productsRoot
    : asArray(
        (productsRoot?.selection_search_product as Record<string, unknown>[] | undefined) ??
          (productsRoot?.product as Record<string, unknown>[] | undefined) ??
          (data?.selection_search_product as Record<string, unknown>[] | undefined) ??
          []
      );

  const rawTotal =
    data?.totalCount ??
    data?.total_count ??
    data?.total_result_count ??
    data?.total_record_count ??
    data?.total ??
    respResult?.totalCount ??
    null;
  const parsedTotal =
    rawTotal !== null && Number.isFinite(Number(rawTotal)) && Number(rawTotal) >= 0
      ? Number(rawTotal)
      : null;

  const products = items.map((it) => {
    const pid = String(it.itemId ?? it.product_id ?? "");
    const title = String(it.title ?? it.product_title ?? `AliExpress Item ${pid}`);
    const normalizedImg = normalizeImageUrl(it.itemMainPic ?? it.product_main_image_url);
    const cost = safeMoney(
      it.targetSalePrice ?? it.salePrice ?? it.sale_price ?? it.targetOriginalPrice ?? it.original_price,
      "0.00"
    );
    const url = String(it.itemUrl ?? it.product_url ?? `https://www.aliexpress.com/item/${pid}.html`);
    const orders = safePositiveInt(it.orders ?? it.volume ?? it.lastest_volume ?? it.order_count);
    const rating = safeRating(it.starRating ?? it.evaluate_rate ?? it.avg_evaluation_rating);
    const reviewCount = safePositiveInt(it.evaluation_count ?? it.reviewCount);
    return {
      externalProductId: pid,
      sourceUrl: url.startsWith("//") ? `https:${url}` : url,
      title,
      subtitle: orders !== undefined ? `${orders} sold` : "",
      description: "",
      categoryHint: inferCategoryHint(title),
      images: normalizedImg ? [normalizedImg] : [],
      currency: String(it.targetSalePriceCurrency ?? it.currency ?? currency),
      baseCost: cost,
      shippingCost: "0.00",
      shippingOptions: [],
      specifications: {},
      variants: [],
      ...(rating ? { rating } : {}),
      ...(reviewCount !== undefined ? { reviewCount } : {}),
      ...(orders !== undefined ? { orderCount: orders } : {}),
      isDemo: false,
    };
  }).filter((p) => p.externalProductId.length > 0);

  return { products, totalCount: parsedTotal };
}

export function normalizeAliExpressSearchResponse(
  rawJson: Record<string, unknown>,
  currency = "USD"
): SupplierCatalogProduct[] {
  return normalizeAliExpressSearchPayload(rawJson, currency).products;
}

/**
 * Parses `aliexpress.ds.recommend.feed.get` (AliExpress-dropship Hot / Bestseller feeds).
 * Handles both `resp_result.result` / `rsp_result.result` and direct `result` IOP envelopes.
 */
export function normalizeAliExpressRecommendFeedResponse(
  rawJson: Record<string, unknown>,
  currency = "USD"
): SupplierCatalogProduct[] {
  const resp =
    (rawJson.aliexpress_ds_recommend_feed_get_response as Record<string, unknown> | undefined) ??
    (rawJson as Record<string, unknown>);
  const respResult =
    (resp.resp_result as Record<string, unknown> | undefined) ??
    (resp.rsp_result as Record<string, unknown> | undefined) ??
    resp;
  const result =
    (respResult.result as Record<string, unknown> | undefined) ??
    (resp.result as Record<string, unknown> | undefined) ??
    (resp.data as Record<string, unknown> | undefined) ??
    respResult;
  const productsRoot = result.products as
    | Record<string, unknown>
    | Record<string, unknown>[]
    | undefined;
  const items = Array.isArray(productsRoot)
    ? productsRoot
    : asArray(
        (productsRoot?.traffic_product_d_t_o as Record<string, unknown>[] | undefined) ??
          (productsRoot?.product as Record<string, unknown>[] | undefined) ??
          (productsRoot?.ds_recommend_product_dto as Record<string, unknown>[] | undefined) ??
          (productsRoot?.selection_search_product as Record<string, unknown>[] | undefined) ??
          (result.traffic_product_d_t_o as Record<string, unknown>[] | undefined) ??
          []
      );

  return items
    .map((it) => {
      const pid = String(it.product_id ?? it.itemId ?? "");
      const title = String(it.product_title ?? it.subject ?? it.title ?? `AliExpress Item ${pid}`);
      const img = normalizeImageUrl(it.product_main_image_url ?? it.itemMainPic);
      const cost = safeMoney(
        it.target_sale_price ??
          it.target_app_sale_price ??
          it.app_sale_price ??
          it.sale_price ??
          it.target_original_price ??
          it.original_price,
        "0.00"
      );
      const url = String(it.product_detail_url ?? it.product_url ?? `https://www.aliexpress.com/item/${pid}.html`);
      const volume = safePositiveInt(it.lastest_volume ?? it.volume ?? it.order_count);
      const rating = safeRating(it.evaluate_rate ?? it.avg_evaluation_rating);
      const reviewCount = safePositiveInt(it.evaluation_count);
      const specs: Record<string, string> = {};
      if (volume !== undefined) {
        specs["Recent Sales"] = String(volume);
      }
      if (rating) {
        specs["Rating"] = rating;
      }
      return {
        externalProductId: pid,
        sourceUrl: url.startsWith("//") ? `https:${url}` : url,
        title,
        subtitle: volume !== undefined ? `DS Bestseller · ${volume} sold` : `DS Hot Feed · ID ${pid}`,
        description: "",
        categoryHint: inferCategoryHint(title),
        images: img ? [img] : [],
        currency: String(it.target_sale_price_currency ?? it.currency ?? currency),
        baseCost: cost,
        shippingCost: "0.00",
        shippingOptions: [],
        specifications: specs,
        variants: [],
        ...(rating ? { rating } : {}),
        ...(reviewCount !== undefined ? { reviewCount } : {}),
        ...(volume !== undefined ? { orderCount: volume } : {}),
        isDemo: false,
      };
    })
    .filter((p) => p.externalProductId.length > 0);
}

/**
 * Extracts available feed names from `aliexpress.ds.feedname.get`.
 */
export function normalizeAliExpressFeedNamesResponse(rawJson: Record<string, unknown>): string[] {
  const resp =
    (rawJson.aliexpress_ds_feedname_get_response as Record<string, unknown> | undefined) ??
    (rawJson as Record<string, unknown>);
  const respResult =
    (resp.resp_result as Record<string, unknown> | undefined) ??
    (resp.rsp_result as Record<string, unknown> | undefined) ??
    resp;
  const result =
    (respResult.result as Record<string, unknown> | undefined) ??
    (resp.result as Record<string, unknown> | undefined) ??
    respResult;
  const promosRoot = result.promos as Record<string, unknown> | Record<string, unknown>[] | undefined;
  const promoList: unknown[] = Array.isArray(promosRoot)
    ? promosRoot
    : asArray<unknown>(
        (promosRoot?.promo as unknown[] | undefined) ??
          (result.feed_names as unknown[] | undefined) ??
          []
      );

  const names = promoList
    .map((p) => {
      if (typeof p === "string") return p.trim();
      if (p && typeof p === "object") {
        const obj = p as Record<string, unknown>;
        return String(obj.promo_name ?? obj.feed_name ?? obj.name ?? "").trim();
      }
      return "";
    })
    .filter(Boolean);

  return Array.from(new Set(names));
}

export class AliExpressProvider implements SupplierProvider {
  public readonly adapterKey = "aliexpress";
  public readonly displayName = "AliExpress Open Platform";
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
      gatewayBaseUrl: config?.gatewayBaseUrl ?? DOCUMENTED_ALIEXPRESS_OAUTH_PATHS.syncGatewayUrl,
      shipToCountry: config?.shipToCountry ?? "US",
      targetCurrency: config?.targetCurrency ?? "USD",
      targetLanguage: config?.targetLanguage ?? "EN",
    };
  }

  private get hasAppCredentials(): boolean {
    return Boolean(this.config.appKey && this.config.appSecret);
  }

  private get hasAccessToken(): boolean {
    return Boolean(this.config.accessToken);
  }

  private async callSyncApi(
    method: string,
    businessParams: Record<string, string>
  ): Promise<Record<string, unknown>> {
    if (!this.hasAppCredentials) {
      throw new AppError(
        "ALIEXPRESS_NOT_CONFIGURED",
        "AliExpress App Key and App Secret are not configured on the server.",
        503
      );
    }
    if (!this.hasAccessToken) {
      throw new AppError(
        "ALIEXPRESS_NOT_AUTHORIZED",
        "Authorize AliExpress via OAuth first (/admin/integrations → Authorize via AliExpress OAuth).",
        401
      );
    }

    const params: Record<string, string> = {
      app_key: this.config.appKey!,
      method,
      session: this.config.accessToken!,
      timestamp: String(Date.now()),
      sign_method: "sha256",
      format: "json",
      v: "2.0",
      ...businessParams,
    };

    const sign = signAliExpressParams(params, this.config.appSecret!, "sha256");
    const url = new URL(this.config.gatewayBaseUrl ?? DOCUMENTED_ALIEXPRESS_OAUTH_PATHS.syncGatewayUrl);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
    url.searchParams.set("sign", sign);

    const res = await fetch(url.toString(), { method: "POST" });
    const json = (await res.json()) as Record<string, unknown>;

    const errResp = json.error_response as Record<string, unknown> | undefined;
    if (errResp) {
      const code = String(errResp.sub_code ?? errResp.code ?? "ALIEXPRESS_API_ERROR");
      const msg = String(errResp.sub_msg ?? errResp.msg ?? "AliExpress API request failed.");
      throw new AppError("ALIEXPRESS_API_ERROR", `${code}: ${msg}`, 502, errResp);
    }
    return json;
  }

  async testConnection(): Promise<SupplierConnectionTestResult> {
    if (!this.hasAppCredentials) {
      return {
        ok: false,
        status: "UNCONFIGURED",
        message: "AliExpress App Key and App Secret are not configured.",
        permissions: REQUIRED_ALIEXPRESS_PERMISSIONS.map((p) => ({ name: p.name, status: "REQUIRED" })),
      };
    }

    if (!this.hasAccessToken) {
      return {
        ok: false,
        status: "PERMISSION_PENDING",
        message:
          "App credentials found, but OAuth authorization has not been completed yet. Click 'Authorize via AliExpress OAuth' above.",
        permissions: REQUIRED_ALIEXPRESS_PERMISSIONS.map((p) => ({ name: p.name, status: "PENDING" })),
      };
    }

    const start = Date.now();
    try {
      const json = await this.callSyncApi("aliexpress.ds.text.search", {
        keyWord: "silk dress",
        local: "en_US",
        countryCode: this.config.shipToCountry ?? "US",
        currency: this.config.targetCurrency ?? "USD",
        pageIndex: "1",
        pageSize: "1",
      });
      const count = normalizeAliExpressSearchResponse(json, this.config.targetCurrency).length;
      const snippet = count === 0 ? ` | raw=${JSON.stringify(json).slice(0, 320)}` : "";
      return {
        ok: true,
        status: "CONNECTED",
        message: `Connected to live AliExpress-dropship API (probe returned ${count} item${count === 1 ? "" : "s"}${snippet}). Live order placement remains safely disabled.`,
        permissions: REQUIRED_ALIEXPRESS_PERMISSIONS.map((p) => ({ name: p.name, status: "GRANTED" })),
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      return {
        ok: false,
        status: "ERROR",
        message: err instanceof Error ? err.message : "AliExpress live API probe failed.",
        permissions: REQUIRED_ALIEXPRESS_PERMISSIONS.map((p) => ({ name: p.name, status: "PENDING" })),
        latencyMs: Date.now() - start,
      };
    }
  }

  async searchProductsWithMeta(
    query: string,
    opts?: { page?: number; limit?: number; sortBy?: string }
  ): Promise<AliExpressSearchMetaResult> {
    const q = query.trim() || "women dress";
    const page = Math.max(1, Math.min(50, Math.floor(opts?.page ?? 1)));
    const pageSize = Math.min(50, Math.max(1, Math.floor(opts?.limit ?? 40)));
    const requestedSort = opts?.sortBy?.trim() ?? "";

    const baseParams: Record<string, string> = {
      keyWord: q,
      local: "en_US",
      countryCode: this.config.shipToCountry ?? "US",
      currency: this.config.targetCurrency ?? "USD",
      pageIndex: String(page),
      pageSize: String(pageSize),
    };

    let json: Record<string, unknown>;
    let sortSent = requestedSort || "default";
    if (requestedSort && requestedSort !== "default") {
      try {
        json = await this.callSyncApi("aliexpress.ds.text.search", {
          ...baseParams,
          sortBy: requestedSort,
        });
      } catch (err) {
        if (err instanceof AppError && err.code === "ALIEXPRESS_API_ERROR") {
          // Some gateway regions reject optional sortBy values; fall back cleanly
          sortSent = "default (sort rejected)";
          json = await this.callSyncApi("aliexpress.ds.text.search", baseParams);
        } else {
          throw err;
        }
      }
    } else {
      json = await this.callSyncApi("aliexpress.ds.text.search", baseParams);
    }

    const { products, totalCount } = normalizeAliExpressSearchPayload(json, this.config.targetCurrency);
    const hasMore =
      totalCount !== null ? page * pageSize < totalCount && products.length > 0 : products.length >= pageSize;

    return {
      products,
      totalCount,
      page,
      pageSize,
      hasMore,
      querySent: q,
      sortSent,
      rawKeys: Object.keys(json),
      rawSnippet: JSON.stringify(json).slice(0, 320),
    };
  }

  async searchProducts(
    query: string,
    opts?: { category?: string; limit?: number; page?: number; sortBy?: string }
  ): Promise<SupplierCatalogProduct[]> {
    const meta = await this.searchProductsWithMeta(query, opts);
    return meta.products;
  }

  async getFeedNames(): Promise<string[]> {
    try {
      const json = await this.callSyncApi("aliexpress.ds.feedname.get", {});
      return normalizeAliExpressFeedNamesResponse(json);
    } catch {
      return [];
    }
  }

  /**
   * Fetches AliExpress Dropshipper hot / bestseller feed via documented `aliexpress.ds.recommend.feed.get`.
   * Automatically checks `aliexpress.ds.feedname.get` if the requested feed returns 0 items.
   */
  async getRecommendFeedWithMeta(opts?: {
    feedName?: string;
    categoryId?: string;
    sort?: "volumeDesc" | "priceAsc" | "priceDesc" | "discountDesc";
    page?: number;
    limit?: number;
  }): Promise<{
    products: SupplierCatalogProduct[];
    feedName: string;
    page: number;
    pageSize: number;
    hasMore: boolean;
    availableFeeds: string[];
    rawSnippet?: string;
  }> {
    const requestedFeed = opts?.feedName?.trim() || "DS bestseller";
    const page = Math.max(1, Math.min(50, Math.floor(opts?.page ?? 1)));
    const pageSize = Math.min(50, Math.max(1, Math.floor(opts?.limit ?? 40)));
    const callFeed = async (feedName: string) => {
      const params: Record<string, string> = {
        feed_name: feedName,
        country: this.config.shipToCountry ?? "US",
        target_currency: this.config.targetCurrency ?? "USD",
        target_language: this.config.targetLanguage ?? "EN",
        page_no: String(page),
        page_size: String(pageSize),
        sort: opts?.sort ?? "volumeDesc",
      };
      if (opts?.categoryId?.trim()) params.category_id = opts.categoryId.trim();
      const json = await this.callSyncApi("aliexpress.ds.recommend.feed.get", params);
      return {
        json,
        products: normalizeAliExpressRecommendFeedResponse(json, this.config.targetCurrency),
      };
    };

    const first = await callFeed(requestedFeed);
    if (first.products.length > 0) {
      return {
        products: first.products,
        feedName: requestedFeed,
        page,
        pageSize,
        hasMore: first.products.length >= pageSize,
        availableFeeds: [],
      };
    }

    const availableFeeds = await this.getFeedNames();
    const fallbackFeed = availableFeeds.find(
      (name) => name.toLowerCase() !== requestedFeed.toLowerCase()
    );
    if (!opts?.feedName && fallbackFeed) {
      const retry = await callFeed(fallbackFeed);
      if (retry.products.length > 0) {
        return {
          products: retry.products,
          feedName: fallbackFeed,
          page,
          pageSize,
          hasMore: retry.products.length >= pageSize,
          availableFeeds,
        };
      }
      return {
        products: [],
        feedName: fallbackFeed,
        page,
        pageSize,
        hasMore: false,
        availableFeeds,
        rawSnippet: JSON.stringify(retry.json).slice(0, 380),
      };
    }

    return {
      products: [],
      feedName: requestedFeed,
      page,
      pageSize,
      hasMore: false,
      availableFeeds,
      rawSnippet: JSON.stringify(first.json).slice(0, 380),
    };
  }

  async getRecommendFeed(opts?: {
    feedName?: string;
    categoryId?: string;
    sort?: "volumeDesc" | "priceAsc" | "priceDesc" | "discountDesc";
    limit?: number;
  }): Promise<SupplierCatalogProduct[]> {
    const res = await this.getRecommendFeedWithMeta(opts);
    return res.products;
  }

  async getProduct(externalProductIdOrUrl: string): Promise<SupplierCatalogProduct> {
    const productId = extractAliExpressProductId(externalProductIdOrUrl);
    const json = await this.callSyncApi("aliexpress.ds.product.get", {
      product_id: productId,
      ship_to_country: this.config.shipToCountry ?? "US",
      target_currency: this.config.targetCurrency ?? "USD",
      target_language: this.config.targetLanguage ?? "EN",
    });
    return normalizeAliExpressProductResponse(json, productId, this.config.targetCurrency);
  }

  async getProductVariants(externalProductId: string): Promise<SupplierCatalogVariant[]> {
    const p = await this.getProduct(externalProductId);
    return p.variants;
  }

  async getShippingOptions(_externalProductId: string, destinationCountry: string): Promise<SupplierShippingOption[]> {
    return [
      {
        code: "AE-STD",
        name: `AliExpress Standard Shipping (${destinationCountry})`,
        cost: "0.00",
        currency: this.config.targetCurrency ?? "USD",
        minDays: 7,
        maxDays: 20,
        trackingAvailable: true,
      },
    ];
  }

  async getInventory(externalProductIds: string[]): Promise<SupplierInventoryItem[]> {
    const now = new Date();
    const out: SupplierInventoryItem[] = [];
    for (const pid of externalProductIds.slice(0, 10)) {
      const p = await this.getProduct(pid);
      for (const v of p.variants) {
        out.push({
          externalProductId: pid,
          externalVariantId: v.externalVariantId,
          stockQuantity: v.stockQuantity,
          isAvailable: v.isAvailable,
          checkedAt: now,
        });
      }
    }
    return out;
  }

  async getPricing(externalProductIds: string[]): Promise<SupplierPricingItem[]> {
    const now = new Date();
    const out: SupplierPricingItem[] = [];
    for (const pid of externalProductIds.slice(0, 10)) {
      const p = await this.getProduct(pid);
      for (const v of p.variants) {
        out.push({
          externalProductId: pid,
          externalVariantId: v.externalVariantId,
          costPrice: v.costPrice,
          shippingCost: v.shippingCost,
          currency: v.currency,
          checkedAt: now,
        });
      }
    }
    return out;
  }

  async placeOrder(_input: SupplierPlaceOrderInput): Promise<SupplierPlaceOrderResult> {
    if (process.env.ENABLE_LIVE_SUPPLIER_ORDERS !== "true") {
      throw new AppError(
        "LIVE_SUPPLIER_ORDERS_DISABLED",
        "Live AliExpress order purchases are strictly disabled (ENABLE_LIVE_SUPPLIER_ORDERS=false). Import and sync products safely in read-only mode first.",
        403
      );
    }
    throw new AppError(
      "ALIEXPRESS_ORDER_FLOW_PENDING",
      "Live AliExpress order creation endpoint is not enabled yet. Keep manual fulfillment until live checkout tests are approved.",
      503
    );
  }

  async getOrderStatus(_externalOrderId: string): Promise<SupplierOrderStatusResult> {
    throw new AppError(
      "ALIEXPRESS_ORDER_FLOW_PENDING",
      "Live AliExpress order status sync is not enabled yet.",
      503
    );
  }

  async getTracking(_externalOrderId: string): Promise<SupplierTrackingResult> {
    throw new AppError(
      "ALIEXPRESS_ORDER_FLOW_PENDING",
      "Live AliExpress tracking sync is not enabled yet.",
      503
    );
  }
}
