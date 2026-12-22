import { Queue } from "bullmq";
import IORedis from "ioredis";
import { db } from "@tramea/database";
import { createLogger, subtractMoney } from "@tramea/shared";
import { calculateSellingPrice, supplierRegistry } from "@tramea/supplier-core";
import { MockSupplierProvider } from "@tramea/supplier-mock";
import { AliExpressProvider } from "@tramea/supplier-aliexpress";
import {
  getEmailAdapter,
  renderOrderConfirmationEmail,
  renderShipmentTrackingEmail,
} from "@tramea/notifications";

const logger = createLogger("miterline-dispatcher");

let registered = false;
export function ensureSuppliersRegistered() {
  if (registered) return;
  supplierRegistry.register(new MockSupplierProvider());
  supplierRegistry.register(new AliExpressProvider());
  registered = true;
}

export type MiterlineQueueName =
  | "product-import"
  | "price-sync"
  | "inventory-sync"
  | "product-update"
  | "supplier-order-submit"
  | "order-status-sync"
  | "tracking-sync"
  | "notifications";

export function getQueueMode(): "BULLMQ" | "INLINE_DEMO" {
  if (process.env.QUEUE_MODE === "bullmq" && process.env.REDIS_URL) {
    return "BULLMQ";
  }
  return "INLINE_DEMO";
}

/**
 * Executes a Miterline job synchronously in local inline-demo mode (when Redis is absent).
 * Keeps the exact same SyncJob persistence contract as BullMQ worker execution.
 */
export async function runInlineJobProcessor(
  queueName: MiterlineQueueName,
  payload: Record<string, unknown>,
  syncJobId: string
): Promise<Record<string, unknown>> {
  ensureSuppliersRegistered();
  await db.syncJob.update({
    where: { id: syncJobId },
    data: { status: "ACTIVE", startedAt: new Date(), attempts: { increment: 1 } },
  });

  try {
    let result: Record<string, unknown>;

    switch (queueName) {
      case "inventory-sync": {
        const supplierId = typeof payload.supplierId === "string" ? payload.supplierId : undefined;
        const supplier = supplierId
          ? await db.supplier.findUnique({ where: { id: supplierId } })
          : await db.supplier.findFirst({ where: { adapterKey: "mock" } });
        if (!supplier) throw new Error("Supplier not found for inventory sync");

        const provider = supplierRegistry.get(supplier.adapterKey);
        const supProducts = await db.supplierProduct.findMany({
          where: { supplierId: supplier.id },
          include: { variants: { include: { mappings: true } } },
        });
        const items = await provider.getInventory(supProducts.map((p) => p.externalProductId));
        let variantsUpdated = 0;
        let outOfStock = 0;

        for (const item of items) {
          const sp = supProducts.find((p) => p.externalProductId === item.externalProductId);
          const sv = sp?.variants.find((v) => v.externalVariantId === item.externalVariantId);
          if (!sv) continue;

          await db.supplierVariant.update({
            where: { id: sv.id },
            data: { stockQuantity: item.stockQuantity, isAvailable: item.isAvailable, lastSyncedAt: new Date() },
          });

          for (const mapping of sv.mappings) {
            const avail = item.stockQuantity === 0 ? "OUT_OF_STOCK" : item.stockQuantity <= 5 ? "LOW_STOCK" : "IN_STOCK";
            if (item.stockQuantity === 0) outOfStock++;
            await db.inventory.upsert({
              where: { variantId: mapping.storeVariantId },
              update: { supplierStock: item.stockQuantity, localStock: item.stockQuantity, lastSyncedAt: new Date() },
              create: { variantId: mapping.storeVariantId, supplierStock: item.stockQuantity, localStock: item.stockQuantity, lastSyncedAt: new Date() },
            });
            await db.productVariant.update({
              where: { id: mapping.storeVariantId },
              data: { availabilityStatus: avail },
            });
            variantsUpdated++;
          }
        }
        result = { supplierCode: supplier.code, isDemo: provider.isDemo, checked: items.length, variantsUpdated, outOfStock };
        break;
      }

      case "price-sync": {
        const supplier = await db.supplier.findFirst({ where: { adapterKey: "mock" } });
        if (!supplier) throw new Error("No supplier found");
        const provider = supplierRegistry.get(supplier.adapterKey);
        const rule = await db.pricingRule.findFirst({
          where: { storeId: supplier.storeId, scope: "GLOBAL", isActive: true },
          orderBy: { priority: "desc" },
        });
        if (!rule) throw new Error("No active global pricing rule");

        const supProducts = await db.supplierProduct.findMany({
          where: { supplierId: supplier.id },
          include: { variants: { include: { mappings: { include: { storeVariant: true } } } } },
        });
        const prices = await provider.getPricing(supProducts.map((p) => p.externalProductId));
        let recorded = 0;

        for (const p of prices) {
          const sp = supProducts.find((x) => x.externalProductId === p.externalProductId);
          const sv = sp?.variants.find((v) => v.externalVariantId === p.externalVariantId);
          if (!sv) continue;
          for (const map of sv.mappings) {
            if (map.storeVariant.manualPriceOverride) continue;
            const breakdown = calculateSellingPrice(p.costPrice, p.shippingCost, {
              markupType: rule.markupType,
              markupValue: rule.markupValue.toString(),
              includeShipping: rule.includeShipping,
              currencyConversionRate: rule.currencyConversionRate.toString(),
              paymentFeePercent: rule.paymentFeePercent.toString(),
              paymentFeeFixed: rule.paymentFeeFixed.toString(),
              minProfitAmount: rule.minProfitAmount.toString(),
              roundingRule: rule.roundingRule,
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
                  reason: "Price sync simulation check",
                  pricingRuleId: rule.id,
                  changedBy: "miterline:price-sync",
                },
              });
              recorded++;
            }
          }
        }
        result = { checked: prices.length, priceChangesRecorded: recorded, isDemo: provider.isDemo };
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
        if (!so) throw new Error("Supplier order not found");
        if (so.externalOrderId && so.status === "SUBMITTED") {
          result = { skipped: true, externalOrderId: so.externalOrderId };
          break;
        }
        if (so.status !== "APPROVED" && so.status !== "FAILED") {
          throw new Error(`Supplier order must be APPROVED before submission (status: ${so.status})`);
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
          include: { supplier: true, order: true },
        });
        if (!so || !so.externalOrderId) {
          throw new Error("Submit supplier order first before syncing tracking");
        }
        const provider = supplierRegistry.get(so.supplier.adapterKey);
        const trk = await provider.getTracking(so.externalOrderId);

        const shipment = await db.shipment.upsert({
          where: { supplierOrderId: so.id },
          update: { status: trk.status, estimatedDeliveryAt: trk.estimatedDeliveryAt },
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

        result = { trackingNumber: trk.trackingNumber, eventsSynced: trk.events.length, status: trk.status };
        break;
      }

      case "notifications": {
        const orderId = String(payload.orderId ?? "");
        const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
        if (!order) throw new Error("Order not found");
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

      default:
        result = { queueName, status: "acknowledged", mode: "INLINE_DEMO" };
    }

    await db.syncJob.update({
      where: { id: syncJobId },
      data: { status: "COMPLETED", result: result as object, completedAt: new Date(), errorMessage: null },
    });
    return result;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    await db.syncJob.update({
      where: { id: syncJobId },
      data: { status: "FAILED", errorMessage, completedAt: new Date() },
    });
    throw err;
  }
}

export async function dispatchMiterlineJob(input: {
  storeId: string;
  queueName: MiterlineQueueName;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  createdBy?: string | null;
}) {
  const mode = getQueueMode();
  const existing = await db.syncJob.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing && existing.status !== "FAILED") {
    return { syncJob: existing, mode, result: existing.result as Record<string, unknown> | null };
  }

  const syncJob = existing
    ? await db.syncJob.update({
        where: { id: existing.id },
        data: { status: "QUEUED", executionMode: mode, errorMessage: null, completedAt: null },
      })
    : await db.syncJob.create({
        data: {
          storeId: input.storeId,
          queueName: input.queueName,
          executionMode: mode,
          status: "QUEUED",
          idempotencyKey: input.idempotencyKey,
          payload: input.payload as object,
          createdBy: input.createdBy ?? null,
        },
      });

  if (mode === "BULLMQ" && process.env.REDIS_URL) {
    const connection = new IORedis(process.env.REDIS_URL, { maxRetriesPerRequest: 2 });
    try {
      const queue = new Queue(input.queueName, { connection });
      const bullJob = await queue.add(
        input.queueName,
        { ...input.payload, syncJobId: syncJob.id },
        {
          jobId: input.idempotencyKey,
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
        }
      );
      await db.syncJob.update({ where: { id: syncJob.id }, data: { bullJobId: String(bullJob.id) } });
      await queue.close();
      return { syncJob, mode, result: { queued: true, bullJobId: String(bullJob.id) } };
    } finally {
      connection.disconnect();
    }
  }

  logger.info("Executing job in INLINE_DEMO mode (Redis not connected)", {
    queueName: input.queueName,
    syncJobId: syncJob.id,
  });
  const result = await runInlineJobProcessor(input.queueName, input.payload, syncJob.id);
  const updated = await db.syncJob.findUnique({ where: { id: syncJob.id } });
  return { syncJob: updated ?? syncJob, mode, result };
}
