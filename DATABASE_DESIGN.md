# Database Design — TRAMÉA & Miterline

**Engine:** PostgreSQL 16  
**ORM:** Prisma ORM  
**Money Storage:** `DECIMAL(12, 2)` paired with explicit ISO-4217 `currency` columns (never floating point).  
**Key Conventions:** CUID/UUID primary keys, `createdAt`/`updatedAt` timestamps, explicit unique constraints and composite indexes for lookups and idempotency.

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
  Store ||--o{ Product : owns
  Store ||--o{ Order : receives
  Store ||--o{ Supplier : connects
  Store ||--o{ PricingRule : configures

  User ||--o{ UserRole : holds
  Role ||--o{ UserRole : assigns
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : defines

  User ||--o{ Address : saves
  User ||--o{ Order : places
  User ||--o| Cart : owns
  User ||--o| Wishlist : owns
  User ||--o{ Review : writes

  Category ||--o{ Product : groups
  Product ||--o{ ProductImage : displays
  Product ||--o{ ProductVariant : offers
  ProductVariant ||--|| Inventory : tracks
  ProductVariant ||--o{ PriceHistory : records

  Supplier ||--o{ SupplierProduct : lists
  SupplierProduct ||--o{ SupplierVariant : exposes
  ProductVariant ||--o{ ProductMapping : maps
  SupplierVariant ||--o{ ProductMapping : linkedTo

  Order ||--o{ OrderItem : contains
  Order ||--o{ Payment : settles
  Order ||--o{ Refund : reverses
  Order ||--o{ SupplierOrder : triggers
  Supplier ||--o{ SupplierOrder : fulfills
  SupplierOrder ||--o{ SupplierOrderItem : includes
  SupplierOrder ||--o| Shipment : dispatches
  Shipment ||--o{ TrackingEvent : logs
```

---

## 2. Schema Table Summary

### Identity, Auth & RBAC
- **`Store`** — Multi-tenant merchant boundary (`id`, `slug`, `name`, `defaultCurrency`, `isDemo`).
- **`User`** — Accounts (compatible with Better Auth: `id`, `email`, `name`, `emailVerified`, `image`, `phone`, `passwordHash` managed by Better Auth `Account`, `role` summary, `isActive`).
- **`Session`**, **`Account`**, **`Verification`** — Better Auth standard secure session/credential/token tables.
- **`Role`** — `SUPER_ADMIN`, `OPERATIONS_MANAGER`, `CATALOG_MANAGER`, `SUPPORT_AGENT`, `CUSTOMER`.
- **`Permission`** — Granular capability keys (`products:read`, `products:write`, `orders:read`, `orders:manage`, `suppliers:manage`, `supplier_orders:approve`, `pricing:manage`, `payments:refund`, `integrations:manage`, `users:manage`, `audit:read`).
- **`UserRole`**, **`RolePermission`** — Normalized RBAC join tables.
- **`Address`** — Customer shipping/billing addresses with default flags.

### Storefront Catalog
- **`Category`** — Hierarchical categories (`womens-clothing`, `lingerie-underwear`, `hair-extensions`, `accessories`) with slug, description, banner SVG/image key, sort order.
- **`Product`** — `storeId`, `categoryId`, `sku` (unique master SKU), `slug` (unique), `title`, `subtitle`, `description`, `specifications` (JSON), `sizeGuideType`, `status` (`DRAFT`, `ACTIVE`, `ARCHIVED`), `isFeatured`, `isBestseller`, `isNewArrival`, `baseCurrency`, `basePrice`, `compareAtPrice`, `isDemo`.
- **`ProductImage`** — Ordered product images (`url`, `altText`, `sortOrder`, `isPrimary`, `variantColor`).
- **`ProductVariant`** — Unique `sku`, `productId`, `title`, `size`, `color`, `colorHex`, `length` (for hair bundles/wigs, e.g., `18"`, `22"`), `price`, `compareAtPrice`, `currency`, `weightGrams`, `isActive`, `availabilityStatus` (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`).
- **`SkuRecord`** — Normalized global SKU registry (`code`, `entityType`, `productVariantId`, `barcode`, `storeId`) for fast uniqueness enforcement and barcode/supplier cross-lookup.
- **`Inventory`** — `variantId` (unique), `localStock`, `supplierStock`, `reservedStock`, `lowStockThreshold`, `trackInventory`, `lastSyncedAt`.
- **`PriceHistory`** — Immutable ledger of `variantId`, `supplierVariantId?`, `oldPrice`, `newPrice`, `supplierCost`, `shippingCost`, `currency`, `reason`, `pricingRuleId?`, `changedBy`, `createdAt`.
- **`Review`** — Product reviews with rating (1–5), title, body, verified purchase flag, moderation status (`PENDING`, `APPROVED`, `REJECTED`).
- **`Coupon`** — Promo codes (`PERCENTAGE`, `FIXED`), min order amount, max discount, usage cap, used count, start/end dates, active flag.
- **`NewsletterSubscriber`** — Email signup records with consent timestamp and source.

### Customer Cart, Wishlist & Orders
- **`Cart`**, **`CartItem`** — Guest (`guestToken`) or user carts with unique `(cartId, variantId)` constraint.
- **`Wishlist`**, **`WishlistItem`** — Persistent customer wishlist (`userId`, `productId`, optional `variantId`).
- **`Order`** — Customer-facing order (`orderNumber` e.g. `ORD-10001`, unique), `userId?`, `guestEmail`, `status` (explicit state machine enum), `currency`, `subtotal`, `discountAmount`, `shippingAmount`, `taxAmount`, `totalAmount`, `couponCode?`, `shippingMethod`, `shippingAddress` (immutable snapshot JSON), `billingAddress` (snapshot JSON), `estimatedGrossProfit`, `paymentStatus`, `idempotencyKey` (unique), `isDemo`, `notes`.
- **`OrderItem`** — Snapshot of purchased line (`orderId`, `productId`, `variantId`, `sku`, `productTitle`, `variantLabel`, `imageUrl`, `quantity`, `unitPrice`, `lineTotal`, `supplierCostSnapshot`, `shippingCostSnapshot`, `currency`).
- **`OrderStatusEvent`** — Immutable timeline of customer order state transitions (`fromStatus`, `toStatus`, `actorId`, `reason`, `metadata`).
- **`Payment`** — Server-verified payment record (`orderId`, `provider` [`DEMO_SANDBOX`, `PAYSTACK`, `FLUTTERWAVE`], `providerReference` unique, `idempotencyKey` unique, `status`, `amount`, `currency`, `feeEstimate`, `verifiedAt`, `rawPayload` sanitized JSON, `webhookVerified`).
- **`Refund`** — Independent refund records (`orderId`, `paymentId`, `amount`, `currency`, `reason`, `status`, `providerReference`, `initiatedBy`, `processedAt`).

### Miterline Dropshipping Engine
- **`Supplier`** — `storeId`, `code` (unique), `name`, `adapterKey` (`mock`, `aliexpress`), `status` (`ACTIVE`, `PAUSED`, `PENDING_SETUP`, `DISABLED`), `country`, `reliabilityScore` (0–100), `avgProcessingDays`, `shippingMethods` (JSON), `isDemo`, `metadata`.
- **`SupplierProduct`** — External catalog listing (`supplierId`, `externalProductId`, `sourceUrl`, `title`, `description`, `images` JSON, `categoryHint`, `rawPayload` JSON, `currency`, `baseCost`, `shippingCost`, `importStatus` [`STAGED`, `DRAFT_CREATED`, `PUBLISHED`, `ARCHIVED`], `importedProductId?`, `lastSyncedAt`).
- **`SupplierVariant`** — External SKU (`supplierProductId`, `externalVariantId`, `sku`, `attributes` JSON e.g. size/color/length, `costPrice`, `shippingCost`, `currency`, `stockQuantity`, `isAvailable`, `lastSyncedAt`).
- **`ProductMapping`** — Explicit join allowing multiple suppliers per store variant (`storeVariantId`, `supplierVariantId`, `supplierId`, `isPrimary`, `priority`, `mappingStatus` [`MAPPED`, `UNMAPPED`, `CONFLICT`], `attributeNotes`, `verifiedBy`, `verifiedAt`). Unique `(storeVariantId, supplierVariantId)`.
- **`PricingRule`** — Configurable rules (`storeId`, `name`, `scope` [`GLOBAL`, `CATEGORY`, `PRODUCT`, `SUPPLIER`], `scopeId?`, `markupType` [`FIXED`, `PERCENTAGE`], `markupValue`, `includeShipping`, `currencyConversionRate`, `paymentFeePercent`, `paymentFeeFixed`, `minProfitAmount`, `roundingRule` [`NONE`, `END_99`, `END_95`, `WHOLE`, `NEAREST_5`], `priority`, `isActive`).
- **`SupplierOrder`** — Completely independent from `Order` (`supplierOrderNumber` e.g. `SUP-50001`, unique), `orderId`, `supplierId`, `externalOrderId?`, `status` (`AWAITING_APPROVAL`, `APPROVED`, `SUBMITTING`, `SUBMITTED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `FAILED`, `CANCELLED`), `paymentStatus`, `fulfilmentStatus`, `supplierSubtotal`, `supplierShippingCost`, `supplierTotal`, `currency`, `idempotencyKey` (unique), `retryCount`, `lastError`, `approvedBy?`, `approvedAt?`, `submittedAt?`, `isDemo`.
- **`SupplierOrderItem`** — Line-level mapping (`supplierOrderId`, `orderItemId`, `supplierVariantId`, `quantity`, `unitCost`, `shippingCost`, `currency`).
- **`Shipment`** — Linked to `SupplierOrder` & `Order` (`orderId`, `supplierOrderId`, `trackingNumber`, `carrier`, `trackingUrl`, `status` [`LABEL_CREATED`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `EXCEPTION`], `shippedAt`, `estimatedDeliveryAt`, `deliveredAt`).
- **`TrackingEvent`** — Chronological scan events (`shipmentId`, `status`, `location`, `description`, `occurredAt`, `source`).

### Operations, Jobs & Settings
- **`SyncJob`** — Persistent log for every queued job (`storeId`, `queueName`, `bullJobId?`, `executionMode` [`BULLMQ`, `INLINE_DEMO`], `status` [`QUEUED`, `ACTIVE`, `COMPLETED`, `FAILED`, `RETRYING`], `idempotencyKey` unique, `payload` JSON, `result` JSON, `errorMessage`, `attempts`, `maxAttempts`, `startedAt`, `completedAt`, `createdBy`).
- **`Notification`** — In-app & email dispatch log (`channel`, `recipient`, `subject`, `templateKey`, `status`, `htmlPreview`, `metadata`, `relatedOrderId?`, `sentAt`, `isRead`).
- **`AuditLog`** — Immutable audit trail (`storeId`, `actorId?`, `actorEmail`, `action`, `entityType`, `entityId`, `before` JSON redacted, `after` JSON redacted, `ipAddress`, `createdAt`).
- **`StoreSettings`** — Singleton-per-store config (`storeId` unique, `storeName`, `supportEmail`, `defaultCurrency`, `supportedCurrencies` JSON, `freeShippingThreshold`, `standardShippingRate`, `expressShippingRate`, `taxRatePercent`, `announcementText`, `requireManualSupplierApproval`, `demoModeBannerEnabled`, `activePaymentProviders` JSON).
- **`IntegrationCredential`** — Server-only encrypted secrets (`storeId`, `providerKey` e.g. `aliexpress`, `paystack`, `flutterwave`, `environment` [`SANDBOX`, `PRODUCTION`], `encryptedPayload`, `iv`, `authTag`, `keyHints` JSON masked last4, `connectionStatus` [`UNCONFIGURED`, `CONNECTED`, `PERMISSION_PENDING`, `ERROR`], `permissions` JSON, `lastTestedAt`, `lastSyncedAt`, `lastError`). Never returns decrypted values to client!

---

## 3. Order State Machine Rules

### Customer Order Transitions
- `PENDING_PAYMENT` → `PAID`, `CANCELLED`
- `PAID` → `PROCESSING`, `SUPPLIER_ORDER_PENDING`, `REFUND_PENDING`, `CANCELLED`
- `PROCESSING` → `SUPPLIER_ORDER_PENDING`, `FULFILLED`, `REFUND_PENDING`, `CANCELLED`
- `SUPPLIER_ORDER_PENDING` → `SUPPLIER_ORDER_FAILED`, `FULFILLED`, `CANCELLED`, `REFUND_PENDING`
- `SUPPLIER_ORDER_FAILED` → `SUPPLIER_ORDER_PENDING` (retry!), `REFUND_PENDING`, `CANCELLED`
- `FULFILLED` → `SHIPPED`, `REFUND_PENDING`
- `SHIPPED` → `IN_TRANSIT`, `DELIVERED`, `REFUND_PENDING`
- `IN_TRANSIT` → `DELIVERED`, `REFUND_PENDING`
- `DELIVERED` → `REFUND_PENDING`
- `REFUND_PENDING` → `REFUNDED`, `PROCESSING` (if refund rejected)
- `CANCELLED`, `REFUNDED` → terminal states.

All invalid transitions throw `InvalidOrderTransitionError` server-side.
