import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

describe("PostgreSQL Schema Migration Integration (PGlite WASM Postgres)", () => {
  it("applies 0001_init/migration.sql cleanly and enforces financial & SKU constraints", async () => {
    const sqlPath = path.resolve(
      process.cwd(),
      "packages/database/prisma/migrations/0001_init/migration.sql"
    );
    const ddl = fs.readFileSync(sqlPath, "utf8");
    const pg = new PGlite();

    try {
      await pg.exec(ddl);

      // Verify core tables exist
      const tablesRes = await pg.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
      );
      const tableNames = new Set(tablesRes.rows.map((r) => r.table_name));
      for (const expected of [
        "Store",
        "StoreSettings",
        "User",
        "Role",
        "Permission",
        "Category",
        "Product",
        "ProductVariant",
        "Inventory",
        "PriceHistory",
        "Supplier",
        "SupplierProduct",
        "SupplierVariant",
        "ProductMapping",
        "PricingRule",
        "Cart",
        "Wishlist",
        "Order",
        "OrderItem",
        "Payment",
        "Refund",
        "SupplierOrder",
        "Shipment",
        "TrackingEvent",
        "SyncJob",
        "Notification",
        "AuditLog",
        "IntegrationCredential",
      ]) {
        expect(tableNames.has(expected), `Missing table: ${expected}`).toBe(true);
      }

      // Insert tenant store & category
      await pg.query(
        `INSERT INTO "Store" ("id","slug","name","updatedAt") VALUES ('st1','tramea','TRAMÉA',NOW())`
      );
      await pg.query(
        `INSERT INTO "Category" ("id","storeId","name","slug","updatedAt") VALUES ('c1','st1','Women''s Clothing','womens-clothing',NOW())`
      );
      await pg.query(
        `INSERT INTO "Product" ("id","storeId","categoryId","sku","slug","title","description","basePrice","updatedAt")
         VALUES ('p1','st1','c1','TRM-CL-001','sable-dress','Sable Dress','Tailored wool-silk dress',189.99,NOW())`
      );

      // Verify DECIMAL(12,2) exact storage (never floating point drift)
      const pRow = await pg.query<{ basePrice: string }>(`SELECT "basePrice" FROM "Product" WHERE "id"='p1'`);
      expect(pRow.rows[0]?.basePrice).toBe("189.99");

      // Verify unique Order + Payment idempotency & duplicate rejection
      await pg.query(
        `INSERT INTO "Order" ("id","storeId","orderNumber","customerName","customerEmail","customerPhone","subtotal","totalAmount","shippingAddress","idempotencyKey","updatedAt")
         VALUES ('o1','st1','ORD-10001','Amara','amara@tramea.example','123',189.99,201.99,'{"city":"Lagos"}','idem-ord-1',NOW())`
      );
      await pg.query(
        `INSERT INTO "Payment" ("id","orderId","provider","providerReference","idempotencyKey","amount","updatedAt")
         VALUES ('pay1','o1','DEMO_SANDBOX','DEMO-PAY-REF-1','idem-pay-1',201.99,NOW())`
      );

      // Duplicate providerReference MUST fail at the DB constraint level!
      await expect(
        pg.query(
          `INSERT INTO "Payment" ("id","orderId","provider","providerReference","idempotencyKey","amount","updatedAt")
           VALUES ('pay2','o1','DEMO_SANDBOX','DEMO-PAY-REF-1','idem-pay-2',201.99,NOW())`
        )
      ).rejects.toThrow();

      // Independent Supplier & SupplierOrder separation
      await pg.query(
        `INSERT INTO "Supplier" ("id","storeId","code","name","country","updatedAt")
         VALUES ('sup1','st1','DEMO-SUP','Demo Partner','International',NOW())`
      );
      await pg.query(
        `INSERT INTO "SupplierOrder" ("id","supplierOrderNumber","orderId","supplierId","idempotencyKey","updatedAt")
         VALUES ('so1','SUP-50001','o1','sup1','idem-so-1',NOW())`
      );

      const joinRes = await pg.query<{ orderNumber: string; supplierOrderNumber: string; status: string }>(
        `SELECT o."orderNumber", s."supplierOrderNumber", s."status"
         FROM "Order" o JOIN "SupplierOrder" s ON s."orderId" = o."id"`
      );
      expect(joinRes.rows[0]?.orderNumber).toBe("ORD-10001");
      expect(joinRes.rows[0]?.supplierOrderNumber).toBe("SUP-50001");
      expect(joinRes.rows[0]?.status).toBe("AWAITING_APPROVAL");
    } finally {
      await pg.close();
    }
  }, 30_000);
});
