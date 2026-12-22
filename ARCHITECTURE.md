# System Architecture — TRAMÉA & Miterline

## 1. High-Level Overview

The platform is built as a **modular monolith monorepo** using **npm workspaces**, cleanly separating web request handling from long-running background job execution while isolating domain logic into reusable packages.

```mermaid
flowchart LR
  Customer["Customer Browser"] --> Web["apps/web (Next.js App Router)"]
  Admin["Admin Operator"] --> Web
  Web --> Shared["packages/shared & validation"]
  Web --> DB["packages/database (Prisma + PostgreSQL)"]
  Web --> Payments["packages/payments (Paystack / Flutterwave Sandbox)"]
  Web --> Core["packages/supplier-core (Miterline Engine)"]
  Core --> Mock["packages/supplier-mock"]
  Core --> Ali["packages/supplier-aliexpress (Placeholder)"]
  Web --> Queue["Redis + BullMQ"]
  Queue --> Worker["apps/worker (Standalone Background Worker)"]
  Worker --> Core
  Worker --> DB
  Worker --> Notif["packages/notifications"]
```

### Why `apps/web` + `apps/worker` (Monorepo Simplification Decision)

The master brief suggests separate `apps/storefront`, `apps/admin`, and `apps/worker`, while explicitly noting:
> *"Prefer a modular monolith with clear domain boundaries. Separate long-running background workers from web request handling... If a simpler monorepo structure is more appropriate, explain the decision and maintain the same separation of responsibilities."*

We chose:
- **`apps/web`** — One Next.js 16 App Router application with strictly separated route groups, layouts, visual identities, and authorization boundaries:
  - `(storefront)/` — Public luxury editorial storefront (`TRAMÉA`)
  - `(auth)/` — Login, registration, password reset
  - `account/` — Authenticated customer dashboard (orders, addresses, wishlist, profile)
  - `admin/` — Protected `Miterline` operations console (RBAC-enforced server-side)
  - `api/` — Versioned REST endpoints, webhooks, Better Auth handler, health checks
- **`apps/worker`** — Standalone TypeScript Node.js process consuming **BullMQ** queues over **Redis**, completely decoupled from web HTTP requests.
- **`packages/*`** — All 9 domain packages remain fully separated so **Miterline** (`supplier-core`, `supplier-mock`, `supplier-aliexpress`, `notifications`) can be extracted into a standalone multi-tenant SaaS later without rewriting business logic.

Benefits:
1. Shared origin simplifies `HttpOnly` SameSite session cookies across storefront, customer account, and admin without cross-subdomain CORS complexity.
2. Faster builds, lower memory footprint on local Windows machines, single production web deployment unit, and independent scaling for `apps/worker`.
3. Every environment can run standard **npm workspaces** with zero external package manager installs (important here because `pnpm` is not installed on the local machine).

---

## 2. Package Boundaries

| Package | Responsibility | Multi-Tenant / SaaS Readiness |
| --- | --- | --- |
| `packages/shared` | Brand constants, currency & minor-unit decimal money helpers, order state machine & transitions, RBAC permission matrix, structured logger, domain error hierarchy | Ready — zero Next.js imports |
| `packages/validation` | Shared Zod schemas for auth, products, variants, checkout, coupons, pricing rules, imports, supplier orders, integration credentials | Ready |
| `packages/database` | Normalized PostgreSQL Prisma schema, migrations, PrismaClient factory (supports `pg` TCP driver & PGlite for local/Vitest), idempotent seed script | Includes `tenantId` / `Store` scoping seam on core catalog & supplier models |
| `packages/ui` | Brand tokens CSS (`tokens.css`), accessible customized UI primitives, custom SVG polygonal artwork & logo components | Ready |
| `packages/supplier-core` | `SupplierProvider` interface, adapter registry, AES-256-GCM credential vault (secret masking), token-bucket rate limiter, exponential retry helper, pricing engine, variant mapping engine, inventory sync engine, supplier order orchestrator | Fully decoupled from TRAMÉA UI |
| `packages/supplier-mock` | Realistic `MockSupplierProvider` serving 32 demo fashion, lingerie, hair, and accessory listings, deterministic stock/price simulation, simulated order creation and progressive tracking events | Explicit `MOCK` mode badge; zero outbound HTTP |
| `packages/supplier-aliexpress` | Typed `AliExpressProvider` scaffold with HMAC signing utility, OAuth token lifecycle shape (documented `/auth/token/create` & `/auth/token/refresh`), and strict guardrails refusing undocumented endpoints | Requires verified `AE-Dropshipper` approval |
| `packages/payments` | `PaymentProvider` interface, `PaystackProvider` (sandbox), `FlutterwaveProvider` (sandbox), `DemoSandboxProvider` (explicit local test checkout), HMAC webhook signature verification, server-side verification & idempotency keys | Zero live payment activation |
| `packages/notifications` | Solid-colour geometric branded HTML email templates, `ConsoleEmailAdapter` (persisted to `Notification` table for admin preview), SMTP-ready adapter interface | Ready |

---

## 3. Dual-Mode Local Infrastructure Strategy

In production (`docker-compose.yml` or managed cloud):
- **Database:** PostgreSQL 16 (`DATABASE_URL=postgresql://...`) via Prisma + `@prisma/adapter-pg`.
- **Queue / Worker:** Redis 7 (`REDIS_URL=redis://...`) consumed by `apps/worker` running BullMQ workers.

For **this local Windows environment** (where neither Docker, `psql`, nor `redis-server` is currently installed):
- **Database:** Prisma's official `prisma dev` local PostgreSQL server (backed by **PGlite** WASM Postgres over TCP) — or an embedded PGlite instance during Vitest integration tests via `@prisma/adapter-pg` / `pglite-prisma-adapter` — running the **exact same PostgreSQL schema and SQL migrations**.
- **Queue:** `apps/worker` implements **real BullMQ queues and processors** for all 8 queues. When `REDIS_URL` is configured, jobs are enqueued via BullMQ to Redis and processed strictly by `apps/worker`. When `REDIS_URL` is absent and `QUEUE_MODE=inline-demo` is explicitly set in local development, the dispatcher persists the exact same `SyncJob` database records and executes the same queue processor handlers locally with a prominent `"INLINE DEMO MODE — Redis not connected"` badge in the Admin dashboard. This ensures honest transparency — we never claim BullMQ/Redis ran when running in inline fallback mode.

---

## 4. Security Architecture

1. **Authentication:** **Better Auth** with Prisma PostgreSQL adapter, `scrypt` / Argon2id-equivalent strong password hashing, `HttpOnly`, `SameSite=Lax`, `Secure` (in production) session cookies.
2. **Authorization (RBAC):** Server-side permission guards on every Admin layout, Server Action, and API route. Built-in roles: `SUPER_ADMIN`, `OPERATIONS_MANAGER`, `CATALOG_MANAGER`, `SUPPORT_AGENT`, `CUSTOMER`.
3. **Customer Data Isolation:** Every `/account` and order-tracking/detail query verifies session ownership (`order.userId === session.user.id`) or matching order reference + verified email token for guest tracking. Customers can never read internal supplier IDs, costs, or supplier names.
4. **Secret Protection:** Integration credentials (`appKey`, `appSecret`, `accessToken`, `refreshToken`) are encrypted at rest with **AES-256-GCM** using `ENCRYPTION_KEY` before saving to `IntegrationCredential`. API responses always mask secrets (`••••••••last4`) and never echo plaintext values back after save.
5. **Payment Integrity:** Checkout creates an order in `PENDING_PAYMENT` state and issues a unique `idempotencyKey`. Only **server-side payment verification** or **HMAC-signed webhooks** inside a serializable DB transaction can transition an order to `PAID`. Duplicate webhooks are ignored cleanly via unique `Payment.providerReference` and `Payment.idempotencyKey`.
6. **Financial Separation & Order State Machine:** Customer orders (`ORD-10001`) and supplier orders (`SUP-50001`) live in separate tables with independent IDs and state machines. A failed supplier order leaves customer order payment intact (`PAID` → `SUPPLIER_ORDER_FAILED`) for safe operator retry with unique supplier idempotency keys (preventing duplicate purchases).
7. **Audit Logging:** Every admin mutation (price override, product status, supplier approval, refund, role change, credential update) records actor, action, entity, before/after JSON diff (redacted for secrets), and timestamp.
8. **Input Validation & Safety:** All external input validated with Zod; Prisma parameterized queries prevent SQL injection; React escaping + strict CSP/sanitization prevent XSS; login/checkout/tracking APIs apply in-memory (or Redis-backed when available) rate limiting.

---

## 5. Monetary Precision

- **Never use IEEE-754 floating-point math for money.**
- Database columns store monetary amounts as PostgreSQL `DECIMAL(12, 2)` paired with explicit ISO-4217 currency codes (`USD` default, with configurable conversion rates supporting `NGN`, `GBP`, `EUR`).
- Application arithmetic in `packages/shared/src/money.ts` converts decimals into integer minor units (`BigInt` / safe integer cents) before multiplication, markup calculation, rounding, fee estimation, or summation.

---

## 6. Background Job Queues (`apps/worker`)

| Queue Name | Purpose | Retries / Backoff | Idempotency Key |
| --- | --- | --- | --- |
| `product-import` | Fetch & stage supplier listing draft into `SupplierProduct` | 3 attempts, exp 5s | `import:{supplierId}:{externalId}` |
| `price-sync` | Pull supplier cost & freight, recalculate selling price rules, record `PriceHistory` | 3 attempts, exp 10s | `price:{supplierId}:{batchDate}` |
| `inventory-sync` | Pull supplier SKU stock, update `Inventory` & variant availability flags | 3 attempts, exp 10s | `inv:{supplierId}:{batchDate}` |
| `product-update` | Sync updated specs/images from supplier listing (non-destructive) | 2 attempts, exp 15s | `upd:{supplierProductId}:{hash}` |
| `supplier-order-submit` | Submit **admin-approved** `SupplierOrder` via adapter | 3 attempts, exp 15s | `supord:{supplierOrderId}` |
| `order-status-sync` | Poll active supplier orders for fulfilment progression | 3 attempts, exp 30s | `stat:{supplierOrderId}:{slot}` |
| `tracking-sync` | Fetch tracking numbers, carrier info, and `TrackingEvent` records | 3 attempts, exp 30s | `trk:{shipmentId}:{slot}` |
| `notifications` | Send branded transactional emails & record delivery status | 4 attempts, exp 5s | `notif:{eventType}:{entityId}` |

---

## 7. AliExpress Open Platform Integration Boundary

Per official documentation (`open.aliexpress.com`):
- **OAuth Endpoints Referenced:** `/auth/token/create`, `/auth/token/refresh` (System Tools).
- **Required Permission Packages:** `AE-Dropshipper`, `AE-Logistics` / `AE-Freight`, and product/category query modules.
- **Signing:** HMAC-MD5 / HMAC-SHA256 sorted-parameter request signature helper implemented in `packages/supplier-aliexpress`.
- **What is NOT implemented (deliberately):** No undocumented or guessed product search, inventory, order placement, or tracking endpoint paths are hardcoded. Calling live operations throws a typed `SupplierIntegrationError("PERMISSION_PENDING" | "NOT_CONFIGURED")` until the operator completes AliExpress developer app verification and verifies exact API method specs inside `open.aliexpress.com`.

---

## 8. Multi-Tenant SaaS Seam

To prepare **Miterline** for standalone SaaS expansion:
- `Store` table represents a merchant tenant (`tramea` is seeded as the default tenant).
- Core domain entities (`Supplier`, `PricingRule`, `SyncJob`, `IntegrationCredential`, `Product`, `Order`) carry `storeId` foreign keys so future onboarding of additional merchants requires tenant auth scoping rather than schema redesign.
