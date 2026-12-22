# Implementation Plan & Progress Tracker — TRAMÉA & Miterline

## Phase Checklist

- [x] **Phase 0: Repository Inspection & Planning**
  - Empty workspace inspected (`node v26.14.0`, `npm.cmd 11.21.3`, `git 2.56.1`, `python 3.12`; no Docker/Postgres/Redis/`pnpm` installed locally).
  - Brand selected: **TRAMÉA** (fashion house) + **Miterline** (internal dropshipping SaaS engine).
  - Palette locked: Warm Alabaster `#F7F4EF`, Espresso Obsidian `#161311`, Terracotta Cinnabar `#A83823`, Burnished Brass `#8E6E3F` — **zero gradients**.
  - Architecture: npm workspaces monorepo (`apps/web`, `apps/worker`, 9 `packages/*`).
  - Docs created: `README.md`, `BRAND_GUIDELINES.md`, `ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `IMPLEMENTATION_PLAN.md`.
  - 10 zero-gradient geometric SVG brand assets created under `packages/ui/assets/brand/` and mirrored to `apps/web/public/brand/`.

- [x] **Phase 1: Foundation & Branding**
  - Root `package.json`, `tsconfig.base.json`, `docker-compose.yml`, `.env.example`, `.gitignore`, local `.env` (gitignored).
  - All 9 domain packages scaffolded and typechecked (`shared`, `validation`, `database`, `ui`, `supplier-core`, `supplier-mock`, `supplier-aliexpress`, `payments`, `notifications`).
  - `apps/web` (Next.js 16.5.3 + React 19.3.1 + Tailwind v4.3.5 + self-hosted `@fontsource` fonts + custom tokens + zero-gradient verification).
  - `apps/worker` (standalone BullMQ/Redis worker process covering all 8 queues).
  - Prisma 7.10.1 client generated and PostgreSQL initial SQL migration generated (`packages/database/prisma/migrations/0001_init/migration.sql`, verified in PGlite WASM PostgreSQL).

- [x] **Phase 2: Visual Assets & Storefront**
  - 11 original editorial fashion/beauty photographs generated via Nano Banana matching TRAMÉA's exact travertine/alabaster/obsidian/cinnabar studio art direction, mirrored cleanly across 20 verified local image files under `apps/web/public/images/`.
  - Idempotent Prisma seed script (`packages/database/src/seed.ts`): 32 demo products (10 clothing, 8 lingerie, 8 hair extensions/wigs, 6 accessories), variants, SKUs, inventory, mock supplier listings & mappings, pricing rules, coupons, reviews, 4 sample orders (`ORD-10001..10004` / `SUP-50001..50004`), RBAC roles, and demo accounts.
  - All storefront public pages built and compiled: Homepage (13 editorial sections), Shop All, 4 Category pages, Product Detail (gallery, zoom lightbox, variants with stock enforcement, size guide, specs, reviews, related), Search, Wishlist, Cart, Checkout, Order Confirmation, Order Tracking, About, Contact, FAQ, Shipping Policy, Returns Policy, Privacy Policy, Terms.
  - SEO metadata, Open Graph, `sitemap.ts`, `robots.ts`, JSON-LD `Product` schema.

- [x] **Phase 3: Customer Accounts & Admin Dashboard**
  - Better Auth integration (login, register, forgot password, profile & password change, addresses, order history, order details with strict ownership checks).
  - Admin shell (distinct Miterline aesthetic on shared tokens) + server-side RBAC enforcement.
  - All 24 admin pages implemented and compiled cleanly: Overview (live DB KPIs + Recharts), Products, Categories, Variants & SKUs, Inventory, Discounts, Product Importer, Suppliers, Variant Mapping, Pricing Rules & Simulator, Supplier Orders, Shipment Tracking, Sync Jobs, Orders, Order Details, Customers, Payments, Refunds, Analytics, Notifications, Integrations, Users & RBAC, Audit Logs, Store Settings.

- [x] **Phase 4: Miterline Dropshipping Engine**
  - `MockSupplierProvider` with 32 realistic demo listings, URL-based simulated import, deterministic inventory & price sync, order placement, failure simulation, retry safety, and progressive tracking events.
  - `ProductMapping`, `PricingRule`, `PriceHistory`, `SupplierOrder`, `Shipment`, `TrackingEvent`, `SyncJob` implemented end-to-end.
  - Honest `QUEUE_MODE=inline-demo` badge when Redis is absent; real BullMQ worker process ready when `REDIS_URL` is configured.

- [x] **Phase 5: Payments & Notifications**
  - `DemoSandboxPaymentProvider`, `PaystackSandboxProvider` (blocks `sk_live_*`), `FlutterwaveSandboxProvider` (blocks live keys), server-side verification, HMAC-signed webhook endpoint with idempotency, and zero-gradient branded HTML email templates.

- [x] **Phase 6: Testing & Build Hardening**
  - 11 / 11 workspaces pass `tsc --noEmit`.
  - Next.js 16 production build (`next build --webpack`) succeeds cleanly across all 81 routes.
  - Zero `linear-gradient` / `radial-gradient` verified across codebase.
  - Vitest unit & PGlite PostgreSQL migration integration tests pass.
  - Playwright E2E spec authored (`tests/e2e/storefront-smoke.spec.ts`); local Chromium browser binaries are not installed yet so live E2E execution awaits browser install + running Postgres instance.

- [x] **Phase 7: AliExpress Readiness (Scaffolded)**
  - `packages/supplier-aliexpress` implements typed `SupplierProvider` interface, HMAC signer, documented OAuth paths (`/auth/token/create`, `/auth/token/refresh`), and strict guardrails refusing unverified live endpoints until `open.aliexpress.com` credentials & `AE-Dropshipper` permissions are approved.

- [x] **Phase 8: Deployment Readiness (Prepared)**
  - `docker-compose.yml` (PostgreSQL 16, Redis 7, worker), `apps/worker/Dockerfile`, `.env.example`, `/api/health`, structured secret-redacting logger, and setup guide in `README.md`.

## Remaining Local Runtime Steps (Before Going Live)
1. Start PostgreSQL 16 & Redis 7 (`docker compose up -d postgres redis`, or run `npx prisma dev` for local PGlite Postgres).
2. Run `npm run db:migrate` (or `prisma migrate deploy`) and `npm run db:seed` twice to populate demo data.
3. Install Playwright Chromium (`npx playwright install chromium`) and run `npm run test:e2e` against the running app & seeded DB.
4. Before enabling live commerce: verify `TRAMÉA` / `Miterline` WHOIS & trademarks, obtain official `open.aliexpress.com` `AE-Dropshipper` approval, configure real Paystack/Flutterwave test keys first, and explicitly flip env safety flags only after approval.
