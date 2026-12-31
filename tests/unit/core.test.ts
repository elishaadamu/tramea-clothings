import { describe, expect, it } from "vitest";
import {
  addMoney,
  applyPriceRounding,
  assertCustomerOrderTransition,
  assertSupplierOrderTransition,
  calculateOrderTax,
  canTransitionCustomerOrder,
  canTransitionSupplierOrder,
  formatMoney,
  hasPermission,
  isAdminRole,
  maskSecret,
  multiplyMoneyByFactor,
  multiplyMoneyByInt,
  percentageOfMoney,
  redactSecrets,
  subtractMoney,
} from "@tramea/shared";
import {
  calculateSellingPrice,
  calculateTieredSellingPrice,
  decryptCredentialPayload,
  encryptCredentialPayload,
} from "@tramea/supplier-core";
import { MOCK_CATALOG_BLUEPRINTS, MockSupplierProvider } from "@tramea/supplier-mock";
import {
  AliExpressProvider,
  buildAliExpressAuthorizeUrl,
  extractAliExpressProductId,
  normalizeAliExpressProductResponse,
  normalizeAliExpressRecommendFeedResponse,
  normalizeAliExpressSearchResponse,
  signAliExpressParams,
} from "@tramea/supplier-aliexpress";
import { DemoSandboxPaymentProvider, PaystackSandboxProvider } from "@tramea/payments";
import { renderNewProductsDigestEmail } from "@tramea/notifications";
import {
  detectDominantBackground,
  removeBackgroundPixels,
} from "../../apps/web/src/lib/bg-remover";
import {
  normalizeHeroBannerConfig,
  resolveHeroTextTone,
} from "../../apps/web/src/lib/hero-banner";
import {
  createEmptyAffinityState,
  decayValue,
  getTopAffinityCategories,
  getTopAffinityProductIds,
  hasAffinitySignals,
  parseAffinityState,
  rankProductsByAffinity,
  recordAffinitySignal,
} from "../../apps/web/src/lib/affinity-store";
import {
  detectCountryFromHeaders,
  resolveCurrencyForCountry,
} from "../../apps/web/src/lib/geo-currency";
import { interleaveProductsByCategory } from "../../apps/web/src/lib/catalog-mix";
import { parseConsent } from "../../apps/web/src/lib/consent-store";
import {
  classifyColorFamily,
  matchesPriceRange,
  normalizeSizeToken,
  sortSizeTokens,
} from "../../apps/web/src/lib/filter-utils";
import {
  formatNewArrivalTimeLeft,
  isProductNewArrival,
  NEW_ARRIVAL_WINDOW_MS,
} from "../../apps/web/src/lib/new-arrival";
import { resolvePromoForCategory } from "../../apps/web/src/lib/promo-utils";
import {
  buildChatbotSystemPrompt,
  rankRelevantCatalogProducts,
  sanitizeChatbotReply,
} from "../../apps/web/src/lib/chatbot-utils";
import {
  extractVideosFromRawPayload,
  normalizeSafeVideoUrl,
} from "../../apps/web/src/lib/product-video-utils";

describe("Decimal-safe money math", () => {
  it("avoids IEEE-754 floating-point drift (0.10 + 0.20 = 0.30)", () => {
    expect(addMoney("0.10", "0.20")).toBe("0.30");
    expect(subtractMoney("100.00", "33.33")).toBe("66.67");
    expect(multiplyMoneyByInt("19.99", 3)).toBe("59.97");
    expect(multiplyMoneyByFactor("100.00", "1.075")).toBe("107.50");
    expect(percentageOfMoney("180.00", "10")).toBe("18.00");
  });

  it("applies psychological rounding rules accurately", () => {
    expect(applyPriceRounding("124.20", "END_99")).toBe("124.99");
    expect(applyPriceRounding("124.20", "END_95")).toBe("124.95");
    expect(applyPriceRounding("124.60", "WHOLE")).toBe("125.00");
    expect(applyPriceRounding("122.00", "NEAREST_5")).toBe("120.00");
    expect(applyPriceRounding("123.00", "NEAREST_5")).toBe("125.00");
    expect(formatMoney("1289.50", "USD")).toBe("$1,289.50");
    expect(formatMoney("15500.00", "NGN")).toBe("₦15,500.00");
  });
});

describe("Order & Supplier State Machine", () => {
  it("enforces valid customer order lifecycle transitions", () => {
    expect(canTransitionCustomerOrder("PENDING_PAYMENT", "PAID")).toBe(true);
    expect(canTransitionCustomerOrder("PAID", "SUPPLIER_ORDER_PENDING")).toBe(true);
    expect(canTransitionCustomerOrder("SUPPLIER_ORDER_PENDING", "SUPPLIER_ORDER_FAILED")).toBe(true);
    expect(canTransitionCustomerOrder("SUPPLIER_ORDER_FAILED", "SUPPLIER_ORDER_PENDING")).toBe(true);
    // Never jump directly from PENDING_PAYMENT to DELIVERED or resurrect CANCELLED
    expect(canTransitionCustomerOrder("PENDING_PAYMENT", "DELIVERED")).toBe(false);
    expect(() => assertCustomerOrderTransition("CANCELLED", "PAID")).toThrow();
  });

  it("enforces manual approval before supplier submission", () => {
    expect(canTransitionSupplierOrder("AWAITING_APPROVAL", "APPROVED")).toBe(true);
    expect(canTransitionSupplierOrder("AWAITING_APPROVAL", "SUBMITTED")).toBe(false);
    expect(canTransitionSupplierOrder("FAILED", "APPROVED")).toBe(true);
    expect(() => assertSupplierOrderTransition("AWAITING_APPROVAL", "SUBMITTING")).toThrow();
  });
});

describe("RBAC authorization matrix", () => {
  it("grants least-privilege access per role", () => {
    expect(hasPermission(["SUPER_ADMIN"], "integrations:manage")).toBe(true);
    expect(hasPermission(["OPERATIONS_MANAGER"], "supplier_orders:approve")).toBe(true);
    expect(hasPermission(["OPERATIONS_MANAGER"], "users:manage")).toBe(false);
    expect(hasPermission(["CATALOG_MANAGER"], "products:write")).toBe(true);
    expect(hasPermission(["CATALOG_MANAGER"], "payments:refund")).toBe(false);
    expect(hasPermission(["SUPPORT_AGENT"], "orders:read")).toBe(true);
    expect(hasPermission(["SUPPORT_AGENT"], "supplier_orders:approve")).toBe(false);
    expect(hasPermission(["CUSTOMER"], "dashboard:view")).toBe(false);
    expect(isAdminRole(["CUSTOMER"])).toBe(false);
    expect(isAdminRole(["CATALOG_MANAGER"])).toBe(true);
  });
});

describe("Miterline Pricing Engine", () => {
  it("computes percentage markup with shipping, fees, and rounding", () => {
    const res = calculateSellingPrice("42.00", "7.50", {
      markupType: "PERCENTAGE",
      markupValue: "140.00",
      includeShipping: true,
      currencyConversionRate: "1.00",
      paymentFeePercent: "2.90",
      paymentFeeFixed: "0.30",
      minProfitAmount: "16.00",
      roundingRule: "END_99",
    });
    expect(res.landedCostConverted).toBe("49.50");
    expect(res.roundedSellingPrice).toBe("118.99");
    expect(Number(res.estimatedGrossProfit)).toBeGreaterThan(60);
    expect(res.minProfitApplied).toBe(false);
  });

  it("applies minimum profit floor when low markup would violate floor", () => {
    const res = calculateSellingPrice("20.00", "5.00", {
      markupType: "FIXED",
      markupValue: "2.00",
      includeShipping: true,
      currencyConversionRate: "1.00",
      paymentFeePercent: "3.00",
      paymentFeeFixed: "0.30",
      minProfitAmount: "15.00",
      roundingRule: "END_99",
    });
    expect(res.minProfitApplied).toBe(true);
    expect(Number(res.estimatedGrossProfit)).toBeGreaterThanOrEqual(14.5);
  });

  it("respects manual price override", () => {
    const res = calculateSellingPrice(
      "30.00",
      "6.00",
      {
        markupType: "PERCENTAGE",
        markupValue: "200.00",
        includeShipping: true,
        currencyConversionRate: "1.00",
        paymentFeePercent: "2.90",
        paymentFeeFixed: "0.30",
        minProfitAmount: "10.00",
        roundingRule: "END_99",
      },
      "199.00"
    );
    expect(res.roundedSellingPrice).toBe("199.00");
  });

  it("computes monotonic tiered profit pricing with >= $10 net profit under $15", () => {
    const low = calculateTieredSellingPrice("3.00", "0.00");
    expect(Number(low.estimatedGrossProfit)).toBeGreaterThanOrEqual(10);
    expect(low.roundedSellingPrice).toBe("13.99");

    const boundaryLow = calculateTieredSellingPrice("14.99", "0.00");
    const boundaryMid = calculateTieredSellingPrice("15.00", "0.00");
    expect(Number(boundaryLow.estimatedGrossProfit)).toBeGreaterThanOrEqual(10);
    expect(Number(boundaryMid.roundedSellingPrice)).toBeGreaterThanOrEqual(Number(boundaryLow.roundedSellingPrice));

    const dress = calculateTieredSellingPrice("25.00", "0.00");
    const midWig = calculateTieredSellingPrice("65.00", "0.00");
    const longWig = calculateTieredSellingPrice("160.00", "0.00");
    expect(Number(dress.roundedSellingPrice)).toBeGreaterThan(Number(boundaryMid.roundedSellingPrice));
    expect(Number(midWig.roundedSellingPrice)).toBeGreaterThan(Number(dress.roundedSellingPrice));
    expect(Number(longWig.roundedSellingPrice)).toBeGreaterThan(Number(midWig.roundedSellingPrice));
    expect(Number(longWig.marginPercent)).toBeLessThan(Number(low.marginPercent));

    const zero = calculateTieredSellingPrice("0.00", "0.00");
    expect(zero.roundedSellingPrice).toBe("0.00");
  });
});

describe("Credential Vault & Redaction", () => {
  it("encrypts and decrypts secrets with AES-256-GCM", () => {
    const testKey = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const blob = encryptCredentialPayload({ appKey: "k_test_12345", appSecret: "s_test_99999" }, testKey);
    expect(blob.encryptedPayload).not.toContain("s_test_99999");
    const decrypted = decryptCredentialPayload(blob, testKey);
    expect(decrypted.appSecret).toBe("s_test_99999");
    expect(maskSecret("s_test_99999")).toBe("••••••••9999");
  });

  it("redacts sensitive fields from logs/audit payloads", () => {
    const clean = redactSecrets({ appSecret: "topsecret", nested: { password: "pw", title: "Dress" } }) as {
      appSecret: string;
      nested: { password: string; title: string };
    };
    expect(clean.appSecret).toBe("[REDACTED]");
    expect(clean.nested.password).toBe("[REDACTED]");
    expect(clean.nested.title).toBe("Dress");
  });
});

describe("MockSupplierProvider & Catalog Integrity", () => {
  it("contains at least 30 realistic products matching category quotas", () => {
    expect(MOCK_CATALOG_BLUEPRINTS.length).toBeGreaterThanOrEqual(30);
    expect(MOCK_CATALOG_BLUEPRINTS.filter((p) => p.categoryHint === "womens-clothing").length).toBeGreaterThanOrEqual(10);
    expect(MOCK_CATALOG_BLUEPRINTS.filter((p) => p.categoryHint === "lingerie-underwear").length).toBeGreaterThanOrEqual(8);
    expect(MOCK_CATALOG_BLUEPRINTS.filter((p) => p.categoryHint === "hair-extensions").length).toBeGreaterThanOrEqual(8);
    expect(MOCK_CATALOG_BLUEPRINTS.filter((p) => p.categoryHint === "accessories").length).toBeGreaterThanOrEqual(4);
    const skus = new Set(MOCK_CATALOG_BLUEPRINTS.map((p) => p.storeSku));
    expect(skus.size).toBe(MOCK_CATALOG_BLUEPRINTS.length);
  });

  it("supports URL import preview, deterministic order placement, failure simulation, and tracking", async () => {
    const mock = new MockSupplierProvider();
    const preview = await mock.getProduct("https://example.invalid/item/12345");
    expect(preview.isDemo).toBe(true);
    expect(preview.variants.length).toBeGreaterThan(0);

    const placed = await mock.placeOrder({
      idempotencyKey: "idem-test-001",
      supplierOrderNumber: "SUP-90001",
      shippingMethodCode: "MOCK-STD",
      recipient: { name: "Ada", phone: "123", line1: "1 St", city: "Lagos", state: "Lagos", country: "Nigeria" },
      items: [{ externalProductId: "MOCK-CL-001", externalVariantId: "M-CL01-SV-1", quantity: 1, expectedUnitCost: "42.00" }],
    });
    expect(placed.isDemo).toBe(true);
    expect(placed.externalOrderId).toMatch(/^DEMO-EXT-/);

    await expect(
      mock.placeOrder({
        idempotencyKey: "idem-fail-001",
        supplierOrderNumber: "SUP-90002",
        shippingMethodCode: "MOCK-STD",
        recipient: { name: "Ada", phone: "123", line1: "1 St", city: "Lagos", state: "Lagos", country: "Nigeria" },
        items: [],
        simulateFailure: true,
      })
    ).rejects.toThrow(/temporary warehouse capacity hold/i);

    const tracking = await mock.getTracking(placed.externalOrderId);
    expect(tracking.trackingNumber).toMatch(/^TRM-EX-/);
    expect(tracking.events.length).toBeGreaterThanOrEqual(2);
  });
});

describe("AliExpressPlaceholder & Payment Webhook Security", () => {
  it("refuses unconfigured AliExpress live calls and computes sorted HMAC signatures", async () => {
    const ali = new AliExpressProvider({});
    const status = await ali.testConnection();
    expect(status.ok).toBe(false);
    expect(status.status).toBe("UNCONFIGURED");
    await expect(ali.searchProducts("dress")).rejects.toThrow(/not configured/i);

    const sig1 = signAliExpressParams({ b: "2", a: "1" }, "secret", "sha256");
    const sig2 = signAliExpressParams({ a: "1", b: "2" }, "secret", "sha256");
    expect(sig1).toBe(sig2);

    const authUrl = new URL(
      buildAliExpressAuthorizeUrl({
        appKey: "568180",
        redirectUri: "https://web-azure-rho-uzmi5gzhz3.vercel.app/api/integrations/aliexpress/callback",
        state: "csrf-state-123",
      })
    );
    expect(authUrl.origin + authUrl.pathname).toBe("https://api-sg.aliexpress.com/oauth/authorize");
    expect(authUrl.searchParams.get("response_type")).toBe("code");
    expect(authUrl.searchParams.get("client_id")).toBe("568180");
    expect(authUrl.searchParams.get("state")).toBe("csrf-state-123");

    expect(extractAliExpressProductId("https://www.aliexpress.com/item/1005006789012345.html?spm=abc")).toBe(
      "1005006789012345"
    );
    expect(extractAliExpressProductId("1005006789012345")).toBe("1005006789012345");
    expect(() => extractAliExpressProductId("not-a-product-url")).toThrow(/Could not extract/i);

    const parsedProd = normalizeAliExpressProductResponse(
      {
        aliexpress_ds_product_get_response: {
          result: {
            ae_item_base_info_dto: {
              product_id: "1005006789012345",
              subject: "Women Mulberry Silk Midi Dress",
            },
            ae_multimedia_info_dto: {
              image_urls: "https://ae01.alicdn.com/kf/a.jpg;https://ae01.alicdn.com/kf/b.jpg",
            },
            ae_item_sku_info_dtos: {
              ae_item_sku_info_d_t_o: [
                {
                  sku_id: "1200001",
                  offer_sale_price: "28.50",
                  sku_available_stock: 14,
                  currency_code: "USD",
                  ae_sku_property_dtos: {
                    ae_sku_property_d_t_o: [
                      {
                        sku_property_name: "Color",
                        property_value_definition_name: "Cinnabar",
                        sku_image: "//ae01.alicdn.com/kf/cinnabar.jpg",
                      },
                      { sku_property_name: "Size", property_value_definition_name: "M" },
                    ],
                  },
                },
              ],
            },
          },
        },
      },
      "1005006789012345"
    );
    expect(parsedProd.isDemo).toBe(false);
    expect(parsedProd.title).toBe("Women Mulberry Silk Midi Dress");
    expect(parsedProd.images.length).toBe(2);
    expect(parsedProd.variants[0]?.attributes.color).toBe("Cinnabar");
    expect(parsedProd.variants[0]?.imageUrl).toBe("https://ae01.alicdn.com/kf/cinnabar.jpg");
    expect(parsedProd.variants[0]?.stockQuantity).toBe(14);

    const parsedSearch = normalizeAliExpressSearchResponse({
      aliexpress_ds_text_search_response: {
        data: {
          products: {
            selection_search_product: [
              {
                itemId: "100500999888777",
                title: "Body Wave Lace Front Human Hair Wig",
                itemMainPic: "//ae01.alicdn.com/kf/wig.jpg",
                targetSalePrice: "79.00",
                targetSalePriceCurrency: "USD",
              },
            ],
          },
        },
      },
    });
    expect(parsedSearch.length).toBe(1);
    expect(parsedSearch[0]?.categoryHint).toBe("hair-extensions");
    expect(parsedSearch[0]?.images[0]).toBe("https://ae01.alicdn.com/kf/wig.jpg");

    const parsedFeed = normalizeAliExpressRecommendFeedResponse({
      aliexpress_ds_recommend_feed_get_response: {
        resp_result: {
          resp_code: 200,
          result: {
            products: {
              traffic_product_d_t_o: [
                {
                  product_id: "100500111222333",
                  product_title: "Mulberry Silk Lace Bralette Set",
                  product_main_image_url: "http://ae01.alicdn.com/kf/lace.jpg",
                  target_sale_price: "14.20",
                  target_sale_price_currency: "USD",
                  lastest_volume: 420,
                },
              ],
            },
          },
        },
      },
    });
    expect(parsedFeed.length).toBe(1);
    expect(parsedFeed[0]?.categoryHint).toBe("lingerie-underwear");
    expect(parsedFeed[0]?.images[0]).toBe("https://ae01.alicdn.com/kf/lace.jpg");
    expect(parsedFeed[0]?.subtitle).toContain("420 sold");
  });

  it("verifies signed payment webhooks and blocks live Paystack keys", () => {
    const demo = new DemoSandboxPaymentProvider("whsec_test");
    const body = JSON.stringify({ reference: "DEMO-PAY-123" });
    const sig = demo.signWebhookPayload(body);
    expect(demo.verifyWebhookSignature(body, sig)).toBe(true);
    expect(demo.verifyWebhookSignature(body, "bad-sig")).toBe(false);
    expect(() => new PaystackSandboxProvider("sk_live_forbidden")).toThrow(/blocked/i);
  });

  it("calculates country-aware tax without charging foreign VAT before registration", () => {
    const ng = calculateOrderTax("Nigeria", "100.00", "7.50");
    expect(ng.collectedAtCheckout).toBe(true);
    expect(ng.taxAmount).toBe("7.50");

    const uk = calculateOrderTax("United Kingdom", "100.00", "7.50");
    expect(uk.collectedAtCheckout).toBe(false);
    expect(uk.taxAmount).toBe("0.00");

    const us = calculateOrderTax("United States", "100.00", "7.50");
    expect(us.collectedAtCheckout).toBe(false);
    expect(us.taxAmount).toBe("0.00");

    const other = calculateOrderTax("Kenya", "100.00", "7.50");
    expect(other.collectedAtCheckout).toBe(false);
    expect(other.taxAmount).toBe("0.00");
  });
});

describe("Collective New Arrivals Digest Email", () => {
  it("renders a single summary email capped at 3 picks with Best Price badge and unsubscribe link", () => {
    const email = renderNewProductsDigestEmail({
      totalNewCount: 10,
      items: [
        {
          title: "Acetate Hair Claw & Clip",
          categoryName: "Accessories",
          price: "11.95",
          currency: "USD",
          imageUrl: "https://example.com/1.jpg",
          productUrl: "https://tramea.example/product/claw",
        },
        {
          title: "Minimalist Gold Hoop",
          categoryName: "Jewelry",
          price: "14.50",
          currency: "USD",
          imageUrl: "https://example.com/2.jpg",
          productUrl: "https://tramea.example/product/hoop",
        },
        {
          title: "Silk Scarf",
          categoryName: "Accessories",
          price: "18.99",
          currency: "USD",
          imageUrl: null,
          productUrl: "https://tramea.example/product/scarf",
        },
        {
          title: "Should Be Omitted",
          categoryName: "Clothing",
          price: "89.00",
          currency: "USD",
          imageUrl: null,
          productUrl: "https://tramea.example/product/omitted",
        },
      ],
      shopUrl: "https://tramea.example/shop?sort=newest",
      unsubscribeUrl: "https://tramea.example/api/newsletter/unsubscribe?email=a@b.com",
      appUrl: "https://tramea.example",
    });

    expect(email.subject).toContain("10 New Arrivals");
    expect(email.html).toContain("Acetate Hair Claw &amp; Clip");
    expect(email.html).toContain("Minimalist Gold Hoop");
    expect(email.html).toContain("Silk Scarf");
    expect(email.html).not.toContain("Should Be Omitted");
    expect(email.html).toContain("Best Price");
    expect(email.html).toContain("$11.95");
    expect(email.html).toContain("Explore All New Arrivals");
    expect(email.html).toContain("Unsubscribe");
  });
});

describe("Hero Banner Studio & Background Remover", () => {
  it("detects dominant studio border color and preserves enclosed subject highlights in edge-flood mode", () => {
    // Build a 10x10 synthetic image: white BG border, red square subject (x:2..7, y:2..7),
    // with a white highlight pixel at the center (5, 5)
    const width = 10;
    const height = 10;
    const buf = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const inSubject = x >= 2 && x <= 7 && y >= 2 && y <= 7;
        const isHighlight = x === 5 && y === 5;
        if (inSubject && !isHighlight) {
          buf[i] = 168;
          buf[i + 1] = 56;
          buf[i + 2] = 35;
          buf[i + 3] = 255;
        } else {
          buf[i] = 250;
          buf[i + 1] = 250;
          buf[i + 2] = 250;
          buf[i + 3] = 255;
        }
      }
    }

    const detected = detectDominantBackground(buf, width, height);
    expect(detected.primaryHex).toBe("#fafafa");
    expect(detected.suggestedTolerance).toBeGreaterThanOrEqual(18);

    const floodOut = removeBackgroundPixels(buf, width, height, {
      targetColors: [detected.primary],
      tolerance: 22,
      feather: 0,
      erode: 0,
      mode: "edge-flood",
    });
    // Outer white corner removed
    expect(floodOut[3]).toBe(0);
    // Red subject preserved
    expect(floodOut[(4 * width + 4) * 4 + 3]).toBe(255);
    // Enclosed white highlight inside subject preserved in edge-flood mode
    expect(floodOut[(5 * width + 5) * 4 + 3]).toBe(255);

    const globalOut = removeBackgroundPixels(buf, width, height, {
      targetColors: [detected.primary],
      tolerance: 22,
      feather: 0,
      erode: 0,
      mode: "global",
    });
    // Global mode removes the interior white pixel too
    expect(globalOut[(5 * width + 5) * 4 + 3]).toBe(0);
  });

  it("resolves readable text contrast and sanitizes hero banner config fields", () => {
    expect(resolveHeroTextTone("#161311", "auto")).toBe("light");
    expect(resolveHeroTextTone("#f3efe8", "auto")).toBe("dark");
    expect(resolveHeroTextTone("#f3efe8", "light")).toBe("light");

    const cfg = normalizeHeroBannerConfig({
      enabled: true,
      bgColor: "#abc",
      imageScale: 99,
      primaryCtaHref: "javascript:alert(1)",
      sourceImageUrl: "https://ae01.alicdn.com/kf/sample.jpg",
    });
    expect(cfg.bgColor).toBe("#aabbcc");
    expect(cfg.imageScale).toBe(1.5);
    expect(cfg.primaryCtaHref).toBe("/shop");
    expect(cfg.sourceImageUrl).toBe("https://ae01.alicdn.com/kf/sample.jpg");
  });
});

describe("Impression Affinity Recommendation Engine", () => {
  it("weights deeper interactions higher, propagates category affinity, and decays over time", () => {
    const t0 = 1_700_000_000_000;
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    let state = createEmptyAffinityState();
    expect(hasAffinitySignals(state, t0)).toBe(false);

    state = recordAffinitySignal(state, "swatch", { id: "p-hat", categorySlug: "accessories" }, t0);
    state = recordAffinitySignal(state, "view", { id: "p-dress", categorySlug: "womens-clothing" }, t0);
    state = recordAffinitySignal(state, "cart_add", { id: "p-ring", categorySlug: "jewelry" }, t0);

    expect(hasAffinitySignals(state, t0)).toBe(true);
    expect(getTopAffinityProductIds(state, 3, t0)).toEqual(["p-ring", "p-dress", "p-hat"]);
    expect(getTopAffinityCategories(state, 3, t0)).toEqual([
      "jewelry",
      "womens-clothing",
      "accessories",
    ]);

    // Half-life decay after 7 days cuts score in half
    const decayed = decayValue(state.products["p-ring"]!.score, t0, t0 + sevenDaysMs);
    expect(decayed).toBeCloseTo(state.products["p-ring"]!.score / 2, 3);
  });

  it("ranks most-interacted products first, then category siblings, preserving order with zero signals", () => {
    const now = 1_700_000_000_000;
    const catalog = [
      { id: "p-1", categorySlug: "womens-clothing" },
      { id: "p-2", categorySlug: "jewelry" },
      { id: "p-3", categorySlug: "hair-extensions" },
      { id: "p-4", categorySlug: "jewelry" },
    ];

    // No signals yet -> original order untouched
    expect(rankProductsByAffinity(catalog, createEmptyAffinityState(), { now }).map((p) => p.id)).toEqual([
      "p-1",
      "p-2",
      "p-3",
      "p-4",
    ]);

    let state = createEmptyAffinityState();
    state = recordAffinitySignal(state, "card_click", { id: "p-4", categorySlug: "jewelry" }, now);
    state = recordAffinitySignal(state, "view", { id: "p-4", categorySlug: "jewelry" }, now);

    // p-4 (direct views + clicks) leads, p-2 (same jewelry category) follows, then original ties
    const ranked = rankProductsByAffinity(catalog, state, { now });
    expect(ranked.map((p) => p.id)).toEqual(["p-4", "p-2", "p-1", "p-3"]);

    // Handles malformed stored JSON safely
    expect(parseAffinityState("{bad json")).toEqual(createEmptyAffinityState());
  });
});

describe("Geo-Currency Country Detection", () => {
  it("maps supported countries to their display currency and falls back to USD", () => {
    expect(resolveCurrencyForCountry("NG")).toBe("NGN");
    expect(resolveCurrencyForCountry("ng")).toBe("NGN");
    expect(resolveCurrencyForCountry("GB")).toBe("GBP");
    expect(resolveCurrencyForCountry("FR")).toBe("EUR");
    expect(resolveCurrencyForCountry("DE")).toBe("EUR");
    expect(resolveCurrencyForCountry("CA")).toBe("CAD");
    expect(resolveCurrencyForCountry("AU")).toBe("AUD");
    expect(resolveCurrencyForCountry("GH")).toBe("GHS");
    expect(resolveCurrencyForCountry("ZA")).toBe("ZAR");
    expect(resolveCurrencyForCountry("AE")).toBe("AED");
    expect(resolveCurrencyForCountry("US")).toBe("USD");
    // Unsupported or missing country codes fall back to USD
    expect(resolveCurrencyForCountry("JP")).toBe("USD");
    expect(resolveCurrencyForCountry("BR")).toBe("USD");
    expect(resolveCurrencyForCountry(null)).toBe("USD");
    expect(resolveCurrencyForCountry("")).toBe("USD");
  });

  it("extracts valid ISO country codes from edge geolocation headers", () => {
    expect(detectCountryFromHeaders(new Headers({ "x-vercel-ip-country": "NG" }))).toBe("NG");
    expect(detectCountryFromHeaders(new Headers({ "cf-ipcountry": "gb" }))).toBe("GB");
    expect(detectCountryFromHeaders(new Headers({ "x-vercel-ip-country": "XX", "cf-ipcountry": "DE" }))).toBe("DE");
    expect(detectCountryFromHeaders(new Headers({ "x-vercel-ip-country": "T1" }))).toBeNull();
    expect(detectCountryFromHeaders(new Headers({}))).toBeNull();
  });
});

describe("Balanced Category Interleaving", () => {
  it("spreads every category into the first 20 products even when one category was imported last", () => {
    const products = [
      ...Array.from({ length: 22 }, (_, i) => ({ id: `j-${i}`, categorySlug: "jewelry" })),
      ...Array.from({ length: 8 }, (_, i) => ({ id: `c-${i}`, categorySlug: "womens-clothing" })),
      ...Array.from({ length: 6 }, (_, i) => ({ id: `h-${i}`, categorySlug: "hair-extensions" })),
      ...Array.from({ length: 5 }, (_, i) => ({ id: `l-${i}`, categorySlug: "lingerie-underwear" })),
      ...Array.from({ length: 2 }, (_, i) => ({ id: `a-${i}`, categorySlug: "accessories" })),
    ];

    const mixed = interleaveProductsByCategory(products, [
      "womens-clothing",
      "lingerie-underwear",
      "hair-extensions",
      "jewelry",
      "accessories",
    ]);

    expect(mixed).toHaveLength(products.length);
    const first20 = mixed.slice(0, 20);
    const catsInFirst20 = new Set(first20.map((p) => p.categorySlug));
    expect(catsInFirst20).toEqual(
      new Set(["womens-clothing", "lingerie-underwear", "hair-extensions", "jewelry", "accessories"])
    );
    // First 5 slots show the top item from each distinct category in order
    expect(mixed.slice(0, 5).map((p) => p.id)).toEqual(["c-0", "l-0", "h-0", "j-0", "a-0"]);
    // No duplicates
    expect(new Set(mixed.map((p) => p.id)).size).toBe(products.length);
  });
});

describe("Cookie & Privacy Consent Parser", () => {
  it("parses valid preferences, enforces essential=true, and ignores malformed JSON", () => {
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent("{broken")).toBeNull();
    expect(parseConsent(JSON.stringify({ version: 2, personalization: true }))).toBeNull();
    expect(
      parseConsent(
        JSON.stringify({
          version: 1,
          essential: false,
          personalization: false,
          updatedAt: "2026-12-25T00:00:00.000Z",
        })
      )
    ).toEqual({
      version: 1,
      essential: true,
      personalization: false,
      updatedAt: "2026-12-25T00:00:00.000Z",
    });
  });
});

describe("Catalog Multi-Facet Filter Utilities", () => {
  it("classifies noisy supplier colour names into clean fashion families", () => {
    expect(classifyColorFamily("TZ13-red")).toBe("red");
    expect(classifyColorFamily("18K Gold Plated")).toBe("gold");
    expect(classifyColorFamily("Natural Black 1B")).toBe("black");
    expect(classifyColorFamily("Honey Blonde 613")).toBe("blonde");
    expect(classifyColorFamily("Mystery Code 99")).toBeNull();
  });

  it("normalizes and sorts garment sizes and hair lengths cleanly", () => {
    expect(normalizeSizeToken("xxl")).toBe("2XL");
    expect(normalizeSizeToken("Free Size")).toBe("One Size");
    expect(normalizeSizeToken("20 inches")).toBe('20"');
    expect(sortSizeTokens(['24"', "L", '16"', "XS", "2XL", "S"])).toEqual([
      "XS",
      "S",
      "L",
      "2XL",
      '16"',
      '24"',
    ]);
  });

  it("matches USD price ranges with open lower and upper bounds", () => {
    expect(matchesPriceRange(19.99, null, 25)).toBe(true);
    expect(matchesPriceRange(25.01, null, 25)).toBe(false);
    expect(matchesPriceRange(75, 50, 100)).toBe(true);
    expect(matchesPriceRange(140, 100, null)).toBe(true);
    expect(matchesPriceRange(99, 100, null)).toBe(false);
  });
});

describe("48-Hour New Arrival Window", () => {
  it("marks products as New only within 48 hours of creation and expires them cleanly", () => {
    const now = 1_700_000_000_000;
    const twelveHoursAgo = new Date(now - 12 * 60 * 60 * 1000);
    const exactLimit = new Date(now - NEW_ARRIVAL_WINDOW_MS);
    const expired = new Date(now - NEW_ARRIVAL_WINDOW_MS - 1000);

    expect(isProductNewArrival(twelveHoursAgo, now)).toBe(true);
    expect(isProductNewArrival(exactLimit, now)).toBe(true);
    expect(isProductNewArrival(expired, now)).toBe(false);
    expect(isProductNewArrival(null, now)).toBe(false);

    expect(formatNewArrivalTimeLeft(twelveHoursAgo, now)).toBe("36h left in New");
    expect(formatNewArrivalTimeLeft(expired, now)).toBeNull();
  });
});

describe("Category-Scoped Discount Code Resolution", () => {
  it("prefers exact category codes, falls back to storewide, and never leaks another category code", () => {
    const promos = [
      { code: "STORE10", categorySlug: null },
      { code: "HAIR20", categorySlug: "hair-extensions" },
      { code: "SILK15", categorySlug: "lingerie-underwear" },
    ];

    expect(resolvePromoForCategory(promos, "hair-extensions")?.code).toBe("HAIR20");
    expect(resolvePromoForCategory(promos, "LINGERIE-UNDERWEAR")?.code).toBe("SILK15");
    expect(resolvePromoForCategory(promos, "jewelry")?.code).toBe("STORE10");

    const categoryOnly = [
      { code: "HAIR20", categorySlug: "hair-extensions" },
      { code: "JEWEL12", categorySlug: "jewelry" },
    ];
    expect(resolvePromoForCategory(categoryOnly, "hair-extensions")?.code).toBe("HAIR20");
    expect(resolvePromoForCategory(categoryOnly, "womens-clothing")).toBeNull();
  });
});

describe("TRAMÉA Concierge Chatbot Context & Safety", () => {
  it("ranks matching catalog items, embeds live email/promos, and scrubs forbidden wording", () => {
    const catalog = [
      {
        title: "613 Blonde Lace Front Wig",
        slug: "613-blonde-wig",
        categoryName: "Hair Extensions & Wigs",
        categorySlug: "hair-extensions",
        priceLabel: "$129.99",
        colors: ["Honey Blonde"],
        sizes: ['20"', '24"'],
        inStock: true,
        isNewArrival: false,
        soldCount: 5,
        reviewCount: 2,
        avgRating: 4.9,
        summary: "Unprocessed virgin human hair lace front unit.",
      },
      {
        title: "Chantilly Lace Bralette Set",
        slug: "chantilly-lace-bralette",
        categoryName: "Lingerie & Intimates",
        categorySlug: "lingerie-underwear",
        priceLabel: "$24.99",
        colors: ["Black"],
        sizes: ["S", "M"],
        inStock: true,
        isNewArrival: true,
        soldCount: 1,
        reviewCount: 0,
        avgRating: 0,
        summary: "Breathable floral lace set.",
      },
    ];

    const matched = rankRelevantCatalogProducts(catalog, "do you have blonde lace wigs?", 1);
    expect(matched[0]?.slug).toBe("613-blonde-wig");

    const prompt = buildChatbotSystemPrompt(
      {
        generatedAt: Date.now(),
        supportEmail: "shop.trameaclothings@gmail.com",
        freeShippingThreshold: "180.00",
        standardShippingRate: "12.00",
        expressShippingRate: "28.00",
        taxRatePercent: "7.50",
        categories: [{ name: "Hair Extensions & Wigs", slug: "hair-extensions", count: 1 }],
        promos: [
          {
            code: "HAIR20",
            benefit: "20% off",
            categoryName: "Hair Extensions & Wigs",
            categorySlug: "hair-extensions",
            minOrder: "50",
            description: "Save on virgin hair.",
            expiresAt: null,
          },
        ],
        catalog,
        realReviewCount: 2,
        realAvgRating: "4.9",
      },
      matched
    );

    expect(prompt).toContain("shop.trameaclothings@gmail.com");
    expect(prompt).toContain("HAIR20");
    expect(prompt).toContain("613 Blonde Lace Front Wig");
    expect(prompt).toContain("/product/613-blonde-wig");

    const scrubbed = sanitizeChatbotReply(
      "We source via AliExpress dropshipping from Mainland China or visit /admin/orders."
    );
    expect(scrubbed).not.toMatch(/aliexpress|dropshipping|mainland china|\/admin/i);
  });
});

describe("Product Video Extraction & Safe URL Validation", () => {
  it("extracts ae_video_dtos from AliExpress responses and rejects unsafe URLs", () => {
    const parsed = normalizeAliExpressProductResponse(
      {
        aliexpress_ds_product_get_response: {
          result: {
            ae_item_base_info_dto: {
              product_id: "100500888777666",
              subject: "Silk Wrap Midi Dress",
            },
            ae_multimedia_info_dto: {
              image_urls: "https://ae01.alicdn.com/kf/dress.jpg",
              ae_video_dtos: {
                ae_video_d_t_o: [
                  {
                    video_url: "//video.aliexpress-media.com/play/sample.mp4",
                    poster_url: "//ae01.alicdn.com/kf/poster.jpg",
                  },
                  {
                    video_url: "javascript:alert(1)",
                  },
                ],
              },
            },
            ae_item_sku_info_dtos: { ae_item_sku_info_d_t_o: [] },
          },
        },
      },
      "100500888777666"
    );

    expect(parsed.videos).toEqual([
      {
        url: "https://video.aliexpress-media.com/play/sample.mp4",
        posterUrl: "https://ae01.alicdn.com/kf/poster.jpg",
      },
    ]);

    expect(normalizeSafeVideoUrl("http://cdn.example.com/v.mp4")).toBe("https://cdn.example.com/v.mp4");
    expect(normalizeSafeVideoUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeSafeVideoUrl("data:text/html,hi")).toBeNull();

    const extracted = extractVideosFromRawPayload({
      videos: [
        { url: "//cdn.example.com/clip.mp4", posterUrl: "https://cdn.example.com/p.jpg" },
        { url: "//cdn.example.com/clip.mp4" },
      ],
    });
    expect(extracted).toHaveLength(1);
    expect(extracted[0]?.url).toBe("https://cdn.example.com/clip.mp4");
  });
});
