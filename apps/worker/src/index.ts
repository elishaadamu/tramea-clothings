import "dotenv/config";
import { Worker, Queue, type Job } from "bullmq";
import IORedis from "ioredis";
import { createLogger, addMoney, subtractMoney } from "@tramea/shared";
import { db } from "@tramea/database";
import {
  calculateSellingPrice,
  supplierRegistry,
} from "@tramea/supplier-core";
import { MockSupplierProvider } from "@tramea/supplier-mock";
import { AliExpressProvider } from "@tramea/supplier-aliexpress";
import {
  getEmailAdapter,
  renderOrderConfirmationEmail,
  renderShipmentTrackingEmail,
} from "@tramea/notifications";

// Register supplier adapters cleanly
supplierRegistry.register(new MockSupplierProvider());
supplierRegistry.register(new AliExpressProvider());

const logger = createLogger("miterline-worker");

export const WORKER_QUEUES = [
  "product-import",
  "price-sync",
  "inventory-sync",
  "product-update",
  "supplier-order-submit",
  "order-status-sync",
  "tracking-sync",
  "notifications",
] as const;

export type WorkerQueueName = (typeof WORKER_QUEUES)[number];

/**
 * Pure job processor shared between BullMQ workers and explicit inline local demo fallback.
 */
export async function executeQueueJob(
  queueName: WorkerQueueName,
  payload: Record<string, unknown>,
  syncJobId?: string
): Promise<Record<string, unknown>> {
  const startedAt = new Date();
  if (syncJobId) {
    await db.syncJob.update({
      where: { id: syncJobId },
      data: { status: "ACTIVE", startedAt, attempts: { increment: 1 } },
    });
  }

  try {
    let result: Record<string, unknown>;

    switch (queueName) {
      case "inventory-sync": {
        const supplierId = String(payload.supplierId ?? "");
        const supplier = supplierId
          ? await db.supplier.findUnique({ where: { id: supplierId } })
          : await db.supplier.findFirst({ where: { adapterKey: "mock" } });
        if (!supplier) throw new Error("Supplier not found for inventory sync");

        const provider = supplierRegistry.get(supplier.adapterKey);
        const supProducts = await db.supplierProduct.findMany({
          where: { supplierId: supplier.id },
          include: { variants: { include: { mappings: true } } },
        });
        const extIds = supProducts.map((p) => p.externalProductId);
        const stockItems = await provider.getInventory(extIds);

        let updatedCount = 0;
        let outOfStockCount = 0;
        for (const item of stockItems) {
          const sp = supProducts.find((p) => p.externalProductId === item.externalProductId);
          const sv = sp?.variants.find((v) => v.externalVariantId === item.externalVariantId);
          if (!sv) continue;

          await db.supplierVariant.update({
            where: { id: sv.id },
            data: {
              stockQuantity: item.stockQuantity,
              isAvailable: item.isAvailable,
              lastSyncedAt: new Date(),
            },
          });

          for (const mapping of sv.mappings) {
            const avail =
              item.stockQuantity === 0
                ? "OUT_OF_STOCK"
                : item.stockQuantity <= 5
                ? "LOW_STOCK"
                : "IN_STOCK";
            if (item.stockQuantity === 0) outOfStockCount++;
            await db.inventory.upsert({
              where: { variantId: mapping.storeVariantId },
              update: {
                supplierStock: item.stockQuantity,
                localStock: item.stockQuantity,
                lastSyncedAt: new Date(),
              },
              create: {
                variantId: mapping.storeVariantId,
                supplierStock: item.stockQuantity,
                localStock: item.stockQuantity,
                lastSyncedAt: new Date(),
              },
            });
            await db.productVariant.update({
              where: { id: mapping.storeVariantId },
              data: { availabilityStatus: avail },
            });
            updatedCount++;
          }
        }
        result = {
          supplierCode: supplier.code,
          isDemo: provider.isDemo,
          checked: stockItems.length,
          variantsUpdated: updatedCount,
          outOfStockVariants: outOfStockCount,
        };
        break;
      }

      case "price-sync": {
        const supplier = await db.supplier.findFirst({ where: { adapterKey: "mock" } });
        if (!supplier) throw new Error("No active supplier found");
        const provider = supplierRegistry.get(supplier.adapterKey);
        const globalRule = await db.pricingRule.findFirst({
          where: { storeId: supplier.storeId, isActive: true, scope: "GLOBAL" },
          orderBy: { priority: "desc" },
        });
        if (!globalRule) throw new Error("No active global pricing rule found");

        const supProducts = await db.supplierProduct.findMany({
          where: { supplierId: supplier.id },
          include: { variants: { include: { mappings: { include: { storeVariant: true } } } } },
        });
        const prices = await provider.getPricing(supProducts.map((p) => p.externalProductId));
        let updated = 0;

        for (const p of prices) {
          const sp = supProducts.find((x) => x.externalProductId === p.externalProductId);
          const sv = sp?.variants.find((v) => v.externalVariantId === p.externalVariantId);
          if (!sv) continue;

          for (const map of sv.mappings) {
            if (map.storeVariant.manualPriceOverride) continue;
            const breakdown = calculateSellingPrice(p.costPrice, p.shippingCost, {
              markupType: globalRule.markupType,
              markupValue: globalRule.markupValue.toString(),
              includeShipping: globalRule.includeShipping,
              currencyConversionRate: globalRule.currencyConversionRate.toString(),
              paymentFeePercent: globalRule.paymentFeePercent.toString(),
              paymentFeeFixed: globalRule.paymentFeeFixed.toString(),
              minProfitAmount: globalRule.minProfitAmount.toString(),
              roundingRule: globalRule.roundingRule,
            });
            const oldPrice = map.storeVariant.price.toString();
            if (oldPrice !== breakdown.roundedSellingPrice) {
              await db.priceHistory.create({
                data: {
                  variantId: map.storeVariantId,
                  supplierVariantId: sv.id,
                  oldPrice,
                  newPrice: breakdown.roundedSellingPrice,
                  supplierCost: p.costPrice,
                  shippingCost: p.shippingCost,
                  currency: "USD",
                  reason: "Automated price sync rule evaluation",
                  pricingRuleId: globalRule.id,
                  changedBy: "worker:price-sync",
                },
              });
              updated++;
            }
          }
        }
        result = { checked: prices.length, priceChangesRecorded: updated, isDemo: provider.isDemo };
        break;
      }

      case "supplier-order-submit": {
        const supplierOrderId = String(payload.supplierOrderId ?? "");
        const simulateFailure = Boolean(payload.simulateFailure);
        const so = await db.supplierOrder.findUnique({
          where: { id: supplierOrderId },
          include: {
            supplier: true,
            order: true,
            items: { include: { supplierVariant: { include: { supplierProduct: true } } } },
          },
        });
        if (!so) throw new Error(`SupplierOrder ${supplierOrderId} not found`);
        if (so.externalOrderId && so.status === "SUBMITTED") {
          result = { skipped: true, reason: "Already submitted (idempotent guard)", externalOrderId: so.externalOrderId };
          break;
        }
        if (so.status !== "APPROVED" && so.status !== "FAILED" && so.status !== "SUBMITTING") {
          throw new Error(`SupplierOrder ${so.supplierOrderNumber} must be APPROVED before submission (current: ${so.status})`);
        }

        const provider = supplierRegistry.get(so.supplier.adapterKey);
        await db.supplierOrder.update({
          where: { id: so.id },
          data: { status: "SUBMITTING", retryCount: { increment: 1 } },
        });

        try {
          const addr = so.order.shippingAddress as Record<string, string>;
          const placement = await provider.placeOrder({
            idempotencyKey: so.idempotencyKey,
            supplierOrderNumber: so.supplierOrderNumber,
            shippingMethodCode: so.shippingMethodCode,
            recipient: {
              name: so.order.customerName,
              phone: so.order.customerPhone,
              line1: addr.line1 ?? "",
              line2: addr.line2,
              city: addr.city ?? "",
              state: addr.state ?? "",
              postalCode: addr.postalCode,
              country: addr.country ?? "",
            },
            items: so.items.map((it) => ({
              externalProductId: it.supplierVariant?.supplierProduct.externalProductId ?? "MOCK-UNKNOWN",
              externalVariantId: it.supplierVariant?.externalVariantId ?? "MOCK-VAR",
              quantity: it.quantity,
              expectedUnitCost: it.unitCost.toString(),
            })),
            simulateFailure,
          });

          await db.supplierOrder.update({
            where: { id: so.id },
            data: {
              externalOrderId: placement.externalOrderId,
              status: "SUBMITTED",
              paymentStatus: placement.isDemo ? "PAID_DEMO" : "PAID",
              fulfilmentStatus: "ACCEPTED_BY_SUPPLIER",
              supplierSubtotal: placement.supplierSubtotal,
              supplierShippingCost: placement.supplierShippingCost,
              supplierTotal: placement.supplierTotal,
              submittedAt: new Date(),
              lastError: null,
            },
          });

          // Update customer order profit estimate safely
          const newProfit = subtractMoney(so.order.totalAmount.toString(), placement.supplierTotal);
          await db.order.update({
            where: { id: so.orderId },
            data: { status: "FULFILLED", estimatedGrossProfit: newProfit },
          });
          await db.orderStatusEvent.create({
            data: {
              orderId: so.orderId,
              fromStatus: so.order.status,
              toStatus: "FULFILLED",
              reason: `Supplier order ${so.supplierOrderNumber} accepted (${placement.isDemo ? "DEMO" : "LIVE"})`,
            },
          });

          result = { externalOrderId: placement.externalOrderId, total: placement.supplierTotal, isDemo: placement.isDemo };
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          await db.supplierOrder.update({
            where: { id: so.id },
            data: { status: "FAILED", fulfilmentStatus: "SUBMISSION_FAILED", lastError: message },
          });
          await db.order.update({
            where: { id: so.orderId },
            data: { status: "SUPPLIER_ORDER_FAILED" },
          });
          await db.orderStatusEvent.create({
            data: {
              orderId: so.orderId,
              fromStatus: so.order.status,
              toStatus: "SUPPLIER_ORDER_FAILED",
              reason: "Supplier order dispatch failed — customer payment remains intact",
            },
          });
          throw err;
        }
        break;
      }

      case "tracking-sync": {
        const supplierOrderId = String(payload.supplierOrderId ?? "");
        const so = await db.supplierOrder.findUnique({
          where: { id: supplierOrderId },
          include: { supplier: true, order: true, shipment: true },
        });
        if (!so || !so.externalOrderId) {
          throw new Error("SupplierOrder must have an externalOrderId before syncing tracking");
        }
        const provider = supplierRegistry.get(so.supplier.adapterKey);
        const trk = await provider.getTracking(so.externalOrderId);

        const shipment = await db.shipment.upsert({
          where: { supplierOrderId: so.id },
          update: {
            status: trk.status,
            estimatedDeliveryAt: trk.estimatedDeliveryAt,
          },
          create: {
            orderId: so.orderId,
            supplierOrderId: so.id,
            trackingNumber: trk.trackingNumber,
            carrier: trk.carrier,
            trackingUrl: trk.trackingUrl,
            status: trk.status,
            shippedAt: new Date(),
            estimatedDeliveryAt: trk.estimatedDeliveryAt,
          },
        });

        await db.trackingEvent.deleteMany({ where: { shipmentId: shipment.id } });
        await db.trackingEvent.createMany({
          data: trk.events.map((ev) => ({
            shipmentId: shipment.id,
            status: ev.status,
            location: ev.location,
            description: ev.description,
            source: provider.isDemo ? "MOCK_CARRIER" : "SUPPLIER_API",
            occurredAt: ev.occurredAt,
          })),
        });

        const nextCustomerStatus = trk.status === "DELIVERED" ? "DELIVERED" : "IN_TRANSIT";
        await db.order.update({ where: { id: so.orderId }, data: { status: nextCustomerStatus } });
        await db.supplierOrder.update({
          where: { id: so.id },
          data: { status: trk.status === "DELIVERED" ? "DELIVERED" : "SHIPPED", fulfilmentStatus: trk.status },
        });

        const email = renderShipmentTrackingEmail({
          orderNumber: so.order.orderNumber,
          customerName: so.order.customerName,
          carrier: trk.carrier,
          trackingNumber: trk.trackingNumber,
          statusLabel: nextCustomerStatus === "DELIVERED" ? "Delivered" : "In Transit",
          trackingPageUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/track?order=${so.order.orderNumber}`,
        });
        await db.notification.create({
          data: {
            storeId: so.order.storeId,
            channel: "EMAIL",
            recipient: so.order.customerEmail,
            subject: email.subject,
            templateKey: "shipment-tracking",
            status: "LOGGED_SANDBOX",
            htmlPreview: email.html,
            relatedOrderId: so.order.id,
            sentAt: new Date(),
          },
        });

        result = {
          trackingNumber: trk.trackingNumber,
          eventsSynced: trk.events.length,
          status: trk.status,
        };
        break;
      }

      case "notifications": {
        const orderId = String(payload.orderId ?? "");
        const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
        if (!order) throw new Error("Order not found for notification");
        const addr = order.shippingAddress as Record<string, string>;
        const tmpl = renderOrderConfirmationEmail({
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          currency: order.currency,
          subtotal: order.subtotal.toString(),
          shippingAmount: order.shippingAmount.toString(),
          discountAmount: order.discountAmount.toString(),
          taxAmount: order.taxAmount.toString(),
          totalAmount: order.totalAmount.toString(),
          items: order.items.map((i) => ({
            title: i.productTitle,
            variantLabel: i.variantLabel,
            quantity: i.quantity,
            lineTotal: i.lineTotal.toString(),
          })),
          shippingAddressLine: [addr.line1, addr.city, addr.state, addr.country].filter(Boolean).join(", "),
          trackingUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/track?order=${order.orderNumber}`,
          isDemo: order.isDemo,
        });
        const adapter = getEmailAdapter();
        const sent = await adapter.send({
          to: order.customerEmail,
          subject: tmpl.subject,
          html: tmpl.html,
          templateKey: "order-confirmation",
          relatedOrderId: order.id,
        });
        await db.notification.create({
          data: {
            storeId: order.storeId,
            channel: "EMAIL",
            recipient: order.customerEmail,
            subject: tmpl.subject,
            templateKey: "order-confirmation",
            status: sent.status,
            htmlPreview: tmpl.html,
            relatedOrderId: order.id,
            sentAt: new Date(),
          },
        });
        result = { messageId: sent.messageId, status: sent.status };
        break;
      }

      case "product-import":
      case "product-update":
      case "order-status-sync": {
        result = {
          queueName,
          note: `Processed ${queueName} cleanly in demo worker`,
          timestamp: new Date().toISOString(),
          totalHint: addMoney("0.00"),
        };
        break;
      }
    }

    if (syncJobId) {
      await db.syncJob.update({
        where: { id: syncJobId },
        data: {
          status: "COMPLETED",
          result: result as object,
          completedAt: new Date(),
          errorMessage: null,
        },
      });
    }
    return result;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    if (syncJobId) {
      await db.syncJob.update({
        where: { id: syncJobId },
        data: { status: "FAILED", errorMessage, completedAt: new Date() },
      });
    }
    throw err;
  }
}

async function startBullMqWorkers() {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    logger.warn("REDIS_URL not configured. Miterline worker requires Redis for BullMQ daemon mode.");
    logger.info("Set REDIS_URL=redis://localhost:6379 and QUEUE_MODE=bullmq (or run `docker compose up -d redis`).");
    process.exit(0);
  }

  const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  logger.info("Starting Miterline BullMQ workers", { queues: WORKER_QUEUES, redisUrl });

  for (const queueName of WORKER_QUEUES) {
    new Queue(queueName, { connection });
    const worker = new Worker(
      queueName,
      async (job: Job<Record<string, unknown>>) => {
        const syncJobId = typeof job.data.syncJobId === "string" ? job.data.syncJobId : undefined;
        logger.info("Processing BullMQ job", { queueName, jobId: job.id, syncJobId });
        return executeQueueJob(queueName, job.data, syncJobId);
      },
      {
        connection,
        concurrency: queueName === "supplier-order-submit" ? 2 : 5,
        limiter: { max: 30, duration: 60_000 },
      }
    );

    worker.on("failed", (job, err) => {
      logger.error("BullMQ job failed", { queueName, jobId: job?.id, err: err.message });
    });
  }
}

const isEntrypoint = process.argv[1]?.includes("apps\\worker") || process.argv[1]?.includes("apps/worker");
if (isEntrypoint) {
  startBullMqWorkers().catch((err) => {
    logger.error("Worker boot failed", { err: err instanceof Error ? err.message : String(err) });
    process.exit(1);
  });
}
