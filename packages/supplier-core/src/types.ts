import type { RoundingRule } from "@tramea/shared";

export interface SupplierShippingOption {
  code: string;
  name: string;
  cost: string;
  currency: string;
  minDays: number;
  maxDays: number;
  trackingAvailable: boolean;
}

export interface SupplierCatalogVariant {
  externalVariantId: string;
  sku: string;
  attributes: {
    size?: string;
    color?: string;
    colorHex?: string;
    length?: string;
    style?: string;
  };
  imageUrl?: string;
  costPrice: string;
  shippingCost: string;
  currency: string;
  stockQuantity: number;
  isAvailable: boolean;
}

export interface SupplierCatalogProduct {
  externalProductId: string;
  sourceUrl: string;
  title: string;
  subtitle?: string;
  description: string;
  categoryHint: "womens-clothing" | "lingerie-underwear" | "hair-extensions" | "jewelry" | "accessories";
  images: string[];
  videos?: Array<{ url: string; posterUrl?: string | null }>;
  currency: string;
  baseCost: string;
  shippingCost: string;
  shippingOptions: SupplierShippingOption[];
  specifications: Record<string, string>;
  variants: SupplierCatalogVariant[];
  rating?: string;
  reviewCount?: number;
  orderCount?: number;
  isDemo: boolean;
}

export interface SupplierInventoryItem {
  externalProductId: string;
  externalVariantId: string;
  stockQuantity: number;
  isAvailable: boolean;
  checkedAt: Date;
}

export interface SupplierPricingItem {
  externalProductId: string;
  externalVariantId: string;
  costPrice: string;
  shippingCost: string;
  currency: string;
  checkedAt: Date;
}

export interface SupplierPlaceOrderInput {
  idempotencyKey: string;
  supplierOrderNumber: string;
  shippingMethodCode: string;
  recipient: {
    name: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
  };
  items: Array<{
    externalProductId: string;
    externalVariantId: string;
    quantity: number;
    expectedUnitCost: string;
  }>;
  simulateFailure?: boolean;
}

export interface SupplierPlaceOrderResult {
  externalOrderId: string;
  status: "SUBMITTED" | "PROCESSING" | "FAILED";
  supplierSubtotal: string;
  supplierShippingCost: string;
  supplierTotal: string;
  currency: string;
  estimatedDispatchDays: number;
  message?: string;
  isDemo: boolean;
}

export interface SupplierOrderStatusResult {
  externalOrderId: string;
  status: "SUBMITTED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "FAILED";
  fulfilmentStatus: string;
  paymentStatus: "PAID_DEMO" | "UNPAID" | "PAID" | "REFUNDED";
  updatedAt: Date;
}

export interface SupplierTrackingEventData {
  status: "LABEL_CREATED" | "IN_TRANSIT" | "OUT_FOR_DELIVERY" | "DELIVERED" | "EXCEPTION";
  location: string;
  description: string;
  occurredAt: Date;
}

export interface SupplierTrackingResult {
  externalOrderId: string;
  trackingNumber: string;
  carrier: string;
  trackingUrl: string;
  status: "LABEL_CREATED" | "IN_TRANSIT" | "OUT_FOR_DELIVERY" | "DELIVERED" | "EXCEPTION";
  estimatedDeliveryAt: Date;
  events: SupplierTrackingEventData[];
}

export interface SupplierConnectionTestResult {
  ok: boolean;
  status: "CONNECTED" | "PERMISSION_PENDING" | "UNCONFIGURED" | "ERROR";
  message: string;
  permissions?: Array<{ name: string; status: "GRANTED" | "PENDING" | "REQUIRED" }>;
  latencyMs?: number;
}

export interface SupplierProvider {
  readonly adapterKey: string;
  readonly displayName: string;
  readonly isDemo: boolean;

  testConnection(): Promise<SupplierConnectionTestResult>;
  searchProducts(query: string, opts?: { category?: string; limit?: number }): Promise<SupplierCatalogProduct[]>;
  getProduct(externalProductIdOrUrl: string): Promise<SupplierCatalogProduct>;
  getProductVariants(externalProductId: string): Promise<SupplierCatalogVariant[]>;
  getShippingOptions(externalProductId: string, destinationCountry: string): Promise<SupplierShippingOption[]>;
  getInventory(externalProductIds: string[]): Promise<SupplierInventoryItem[]>;
  getPricing(externalProductIds: string[]): Promise<SupplierPricingItem[]>;
  placeOrder(input: SupplierPlaceOrderInput): Promise<SupplierPlaceOrderResult>;
  getOrderStatus(externalOrderId: string): Promise<SupplierOrderStatusResult>;
  getTracking(externalOrderId: string): Promise<SupplierTrackingResult>;
}

export interface PricingRuleInput {
  markupType: "FIXED" | "PERCENTAGE";
  markupValue: string;
  includeShipping: boolean;
  currencyConversionRate: string;
  paymentFeePercent: string;
  paymentFeeFixed: string;
  minProfitAmount: string;
  roundingRule: RoundingRule;
}

export interface PricingBreakdown {
  supplierCostUsd: string;
  shippingCostUsd: string;
  landedCostConverted: string;
  rawTargetPrice: string;
  roundedSellingPrice: string;
  estimatedPaymentFee: string;
  estimatedGrossProfit: string;
  marginPercent: string;
  minProfitApplied: boolean;
}
