# TRAMÉA — Editorial Women's Fashion & Miterline Dropshipping Engine

**TRAMÉA** is a women's fashion ecommerce platform offering ready-to-wear clothing, lingerie and underwear, virgin human hair extensions and wigs, and fashion accessories.

Under the hood, **Miterline** is an independently architected dropshipping management engine supporting supplier profiles, product importing, variant mapping, configurable pricing rules, inventory/price synchronization, manual-approval supplier orders, shipment tracking, and background job orchestration — designed to grow into a standalone multi-merchant, multi-supplier SaaS.

> **Important Status Notice:** Supplier fulfillment and payment gateways currently operate strictly in **DEMO / SANDBOX** mode. No live supplier purchases or live payment charges are enabled. The AliExpress integration (`packages/supplier-aliexpress`) is a documented, typed placeholder awaiting official `open.aliexpress.com` developer credentials and `AE-Dropshipper` permission approval.

---

## Documentation

- [BRAND_GUIDELINES.md](./BRAND_GUIDELINES.md) — Identity, logo system, solid-colour zero-gradient palette, typography, packaging & email branding.
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Modular monolith monorepo layout, security architecture, queues, multi-tenant SaaS seam.
- [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) — Normalized PostgreSQL schema, decimal-safe money rules, order state machine.
- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) — Phased roadmap and progress checklist.

---

## Repository Structure

```text
apps/
  web/                   # Next.js App Router (Storefront + Account + Admin + API)
  worker/                # Standalone BullMQ / Redis background worker process
packages/
  database/              # Prisma PostgreSQL schema, migrations, seed script
  shared/                # Money math, order state machine, RBAC, errors, logger
  validation/            # Shared Zod schemas
  ui/                    # Tokens, accessible primitives, polygonal SVG artwork & logos
  supplier-core/         # Provider interface, registry, pricing/mapping/sync/order engines
  supplier-mock/         # Explicit DEMO mock supplier provider
  supplier-aliexpress/   # Typed AliExpress Open Platform placeholder
  payments/              # Paystack / Flutterwave / Demo sandbox adapters & webhooks
  notifications/         # Branded HTML email templates & sandbox/SMTP adapters
```

---

## Local Quick Start

> On Windows PowerShell where script execution is restricted, use `npm.cmd` / `npx.cmd`.

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment**
   Copy `.env.example` to `.env` and set strong random values for `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, and `WEBHOOK_SECRET`.
3. **Start PostgreSQL**
   - **No Docker needed (built-in local PGlite Postgres):** open a separate terminal and run:
     ```powershell
     npm.cmd run db:local
     ```
     This starts a persistent PostgreSQL TCP server on `127.0.0.1:5432` and automatically initializes `0001_init/migration.sql` on first boot (no separate `db:migrate` required for local PGlite!).
   - **With Docker (production-matching Postgres + Redis):** `docker compose up -d postgres redis`, then run `npm run db:migrate`.
4. **Seed (idempotent — safe to run repeatedly)**
   ```powershell
   npm.cmd run db:generate
   npm.cmd run db:seed
   ```
5. **Run web app & worker**
   ```powershell
   npm.cmd run dev
   # Separate terminal (only when REDIS_URL is configured):
   npm.cmd run worker:dev
   ```

### Seeded Demo Accounts (Local Development Only)
- **Super Admin:** `admin@tramea.example` / `TrameaAdmin!2026`
- **Operations Manager:** `ops@tramea.example` / `TrameaOps!2026`
- **Demo Customer:** `amara@tramea.example` / `TrameaShop!2026`

---

## Testing

```bash
npm run test          # Vitest unit & integration tests
npm run test:e2e      # Playwright end-to-end tests
npm run typecheck     # Strict TypeScript check across workspaces
npm run build         # Production Next.js & worker build
```
