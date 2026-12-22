import crypto from "node:crypto";
import { addMoney, multiplyMoneyByInt, AppError } from "@tramea/shared";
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
import { DEFAULT_DEMO_SHIPPING, MOCK_CATALOG_BLUEPRINTS } from "./catalog";

export * from "./catalog";

/**
 * Explicit DEMO Mock Supplier Provider for Miterline.
 * Zero external network calls. Clearly flags all responses with isDemo: true.
 * Supports deterministic simulation of inventory shifts, order failures, and tracking events.
 */
export class MockSupplierProvider implements SupplierProvider {
  public readonly adapterKey = "mock";
  public readonly displayName = "TRAMÉA Demo Supply Partner (MOCK)";
  public readonly isDemo = true;

  async testConnection(): Promise<SupplierConnectionTestResult> {
    return {
      ok: true,
      status: "CONNECTED",
      message:
        "DEMO mock supplier adapter active. All catalog imports, stock checks, orders, and tracking events are simulated locally with zero real purchases.",
      permissions: [
        { name: "Mock Catalog Import", status: "GRANTED" },
        { name: "Mock Stock & Price Sync", status: "GRANTED" },
        { name: "Mock Order Submission", status: "GRANTED" },
        { name: "Mock Tracking Progression", status: "GRANTED" },
      ],
      latencyMs: 12,
    };
  }

  async searchProducts(
    query: string,
    opts?: { category?: string; limit?: number }
  ): Promise<SupplierCatalogProduct[]> {
    const q = query.trim().toLowerCase();
    const filtered = MOCK_CATALOG_BLUEPRINTS.filter((item) => {
      const catMatch = !opts?.category || item.categoryHint === opts.category;
      const qMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.externalProductId.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
    return filtered.slice(0, opts?.limit ?? 20);
  }

  async getProduct(externalProductIdOrUrl: string): Promise<SupplierCatalogProduct> {
    const raw = externalProductIdOrUrl.trim();
    const normalizedId = raw.split("/").filter(Boolean).pop()?.split("?")[0]?.toUpperCase() ?? raw.toUpperCase();

    const exact = MOCK_CATALOG_BLUEPRINTS.find(
      (p) =>
        p.externalProductId.toUpperCase() === normalizedId ||
        p.sourceUrl.toLowerCase() === raw.toLowerCase() ||
        p.slug.toLowerCase() === raw.toLowerCase()
    );
    if (exact) return exact;

    // Support URL-based simulated import for arbitrary pasted URLs (e.g. demo testing)
    if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("mock://")) {
      const hash = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 6).toUpperCase();
      return {
        externalProductId: `MOCK-IMP-${hash}`,
        sourceUrl: raw,
        title: `Imported Atelier Silk Wrap Dress (${hash})`,
        subtitle: "Simulated URL preview from MockSupplierProvider — DEMO ONLY",
        description:
          "Simulated product listing staged via Miterline URL importer. Replace title, imagery, specifications, and pricing rules before publishing to the TRAMÉA storefront.",
        categoryHint: "womens-clothing",
        images: ["/images/cl-satin-midi.jpg", "/images/cat-clothing.jpg"],
        currency: "USD",
        baseCost: "24.50",
        shippingCost: "6.50",
        shippingOptions: DEFAULT_DEMO_SHIPPING,
        specifications: {
          ImportSource: "Mock URL Importer (No Live Scraping)",
          Composition: "Simulated 100% Satin Viscose",
        },
        variants: [
          {
            externalVariantId: `MOCK-IMP-${hash}-S`,
            sku: `MIMP-${hash}-BLK-S`,
            attributes: { size: "S", color: "Obsidian", colorHex: "#161311" },
            costPrice: "24.50",
            shippingCost: "6.50",
            currency: "USD",
            stockQuantity: 18,
            isAvailable: true,
          },
          {
            externalVariantId: `MOCK-IMP-${hash}-M`,
            sku: `MIMP-${hash}-BLK-M`,
            attributes: { size: "M", color: "Obsidian", colorHex: "#161311" },
            costPrice: "24.50",
            shippingCost: "6.50",
            currency: "USD",
            stockQuantity: 14,
            isAvailable: true,
          },
          {
            externalVariantId: `MOCK-IMP-${hash}-L`,
            sku: `MIMP-${hash}-CIN-L`,
            attributes: { size: "L", color: "Cinnabar", colorHex: "#A83823" },
            costPrice: "25.50",
            shippingCost: "6.50",
            currency: "USD",
            stockQuantity: 6,
            isAvailable: true,
          },
        ],
        isDemo: true,
      };
    }

    throw new AppError(
      "MOCK_PRODUCT_NOT_FOUND",
      `Demo supplier listing "${raw}" was not found. Paste a valid URL or a mock ID such as MOCK-CL-001.`,
      404
    );
  }

  async getProductVariants(externalProductId: string): Promise<SupplierCatalogVariant[]> {
    const product = await this.getProduct(externalProductId);
    return product.variants;
  }

  async getShippingOptions(
    _externalProductId: string,
    _destinationCountry: string
  ): Promise<SupplierShippingOption[]> {
    return DEFAULT_DEMO_SHIPPING;
  }

  async getInventory(externalProductIds: string[]): Promise<SupplierInventoryItem[]> {
    const now = new Date();
    const out: SupplierInventoryItem[] = [];
    for (const pid of externalProductIds) {
      const bp = MOCK_CATALOG_BLUEPRINTS.find((p) => p.externalProductId === pid);
      if (!bp) continue;
      for (const v of bp.variants) {
        // Gentle deterministic variation so admins see real sync deltas without randomly wiping catalog
        const seed = pid.charCodeAt(pid.length - 1) + now.getMinutes();
        const delta = v.stockQuantity === 0 ? 0 : (seed % 3) - 1;
        const nextQty = v.stockQuantity === 0 ? 0 : Math.max(1, v.stockQuantity + delta);
        out.push({
          externalProductId: pid,
          externalVariantId: v.externalVariantId,
          stockQuantity: nextQty,
          isAvailable: nextQty > 0,
          checkedAt: now,
        });
      }
    }
    return out;
  }

  async getPricing(externalProductIds: string[]): Promise<SupplierPricingItem[]> {
    const now = new Date();
    const out: SupplierPricingItem[] = [];
    for (const pid of externalProductIds) {
      const bp = MOCK_CATALOG_BLUEPRINTS.find((p) => p.externalProductId === pid);
      if (!bp) continue;
      for (const v of bp.variants) {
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

  async placeOrder(input: SupplierPlaceOrderInput): Promise<SupplierPlaceOrderResult> {
    if (input.simulateFailure) {
      throw new AppError(
        "SUPPLIER_TEMPORARY_ERROR",
        "Simulated DEMO supplier rejection: temporary warehouse capacity hold. Safe to retry with the same idempotency key.",
        503
      );
    }

    const digest = crypto
      .createHash("sha256")
      .update(input.idempotencyKey)
      .digest("hex")
      .slice(0, 10)
      .toUpperCase();

    let subtotal = "0.00";
    for (const item of input.items) {
      subtotal = addMoney(subtotal, multiplyMoneyByInt(item.expectedUnitCost, item.quantity));
    }
    const shipOpt =
      DEFAULT_DEMO_SHIPPING.find((s) => s.code === input.shippingMethodCode) ?? DEFAULT_DEMO_SHIPPING[0]!;
    const total = addMoney(subtotal, shipOpt.cost);

    return {
      externalOrderId: `DEMO-EXT-${digest}`,
      status: "SUBMITTED",
      supplierSubtotal: subtotal,
      supplierShippingCost: shipOpt.cost,
      supplierTotal: total,
      currency: "USD",
      estimatedDispatchDays: 2,
      message: "Accepted by DEMO Mock Supplier (zero live purchase executed).",
      isDemo: true,
    };
  }

  async getOrderStatus(externalOrderId: string): Promise<SupplierOrderStatusResult> {
    return {
      externalOrderId,
      status: "SHIPPED",
      fulfilmentStatus: "DISPATCHED_FROM_DEMO_HUB",
      paymentStatus: "PAID_DEMO",
      updatedAt: new Date(),
    };
  }

  async getTracking(externalOrderId: string): Promise<SupplierTrackingResult> {
    const hash = crypto
      .createHash("sha256")
      .update(externalOrderId)
      .digest("hex")
      .slice(0, 10)
      .toUpperCase();
    const trackingNumber = `TRM-EX-${hash}`;
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    return {
      externalOrderId,
      trackingNumber,
      carrier: "TRAMÉA Global Express (Demo Carrier)",
      trackingUrl: `/track`,
      status: "IN_TRANSIT",
      estimatedDeliveryAt: new Date(now + 4 * dayMs),
      events: [
        {
          status: "LABEL_CREATED",
          location: "Origin Consolidation Hub",
          description: "Parcel sealed in signature matte obsidian mailer and dispatch manifest created.",
          occurredAt: new Date(now - 2 * dayMs),
        },
        {
          status: "IN_TRANSIT",
          location: "International Export Facility",
          description: "Cleared export inspection and departed airfreight terminal.",
          occurredAt: new Date(now - 1 * dayMs),
        },
        {
          status: "IN_TRANSIT",
          location: "Regional Sorting Gateway",
          description: "Arrived at regional customs gateway awaiting final courier handoff.",
          occurredAt: new Date(now - 6 * 60 * 60 * 1000),
        },
      ],
    };
  }
}
