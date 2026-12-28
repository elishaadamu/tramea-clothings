import { db } from "@tramea/database";
import {
  addMoney,
  AppError,
  compareMoney,
  multiplyMoneyByInt,
  percentageOfMoney,
  subtractMoney,
} from "@tramea/shared";
import { estimatePaymentFee, type PaymentProviderKey } from "@tramea/payments";
import { getDefaultStore, logAuditEvent } from "./audit";
import { dispatchMiterlineJob } from "./suppliers";
import { getCouponCategoryScopes } from "./coupon-scopes";

export async function generateNextOrderNumber(prefix: "ORD" | "SUP"): Promise<string> {
  if (prefix === "ORD") {
    const count = await db.order.count();
    const candidate = `${prefix}-${10001 + count}`;
    const clash = await db.order.findUnique({ where: { orderNumber: candidate } });
    return clash ? `${prefix}-${10001 + count + Math.floor(Math.random() * 900)}` : candidate;
  }
  const count = await db.supplierOrder.count();
  const candidate = `${prefix}-${50001 + count}`;
  const clash = await db.supplierOrder.findUnique({ where: { supplierOrderNumber: candidate } });
  return clash ? `${prefix}-${50001 + count + Math.floor(Math.random() * 900)}` : candidate;
}

export interface CouponCartItemLine {
  categorySlug: string;
  lineTotal: string;
}

export async function computeCouponDiscount(
  couponCode: string | undefined,
  subtotal: string,
  cartItems?: CouponCartItemLine[]
): Promise<{ discount: string; appliedCode: string | null; categorySlug?: string | null; error?: string }> {
  const code = couponCode?.trim().toUpperCase();
  if (!code) return { discount: "0.00", appliedCode: null, categorySlug: null };

  const coupon = await db.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) {
    return { discount: "0.00", appliedCode: null, error: "Invalid or inactive promo code." };
  }
  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) {
    return { discount: "0.00", appliedCode: null, error: "Promo code is not active yet." };
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { discount: "0.00", appliedCode: null, error: "Promo code has expired." };
  }
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    return { discount: "0.00", appliedCode: null, error: "Promo code usage limit reached." };
  }

  const scopes = await getCouponCategoryScopes();
  const scopedCategory = scopes[code] ?? null;
  let eligibleSubtotal = subtotal;

  if (scopedCategory && cartItems && cartItems.length > 0) {
    let matchedSum = "0.00";
    for (const item of cartItems) {
      if (item.categorySlug.trim().toLowerCase() === scopedCategory) {
        matchedSum = addMoney(matchedSum, item.lineTotal);
      }
    }
    if (compareMoney(matchedSum, "0.00") <= 0) {
      const cat = await db.category.findFirst({
        where: { slug: scopedCategory },
        select: { name: true },
      });
      const label = cat?.name ?? scopedCategory;
      return {
        discount: "0.00",
        appliedCode: null,
        categorySlug: scopedCategory,
        error: `Code ${code} applies only to ${label} pieces.`,
      };
    }
    eligibleSubtotal = matchedSum;
  }

  if (compareMoney(eligibleSubtotal, coupon.minOrderAmount.toString()) < 0) {
    return {
      discount: "0.00",
      appliedCode: null,
      categorySlug: scopedCategory,
      error: scopedCategory
        ? `Minimum spend of $${coupon.minOrderAmount.toString()} in eligible pieces required for ${code}.`
        : `Minimum order of $${coupon.minOrderAmount.toString()} required for ${code}.`,
    };
  }

  let discount =
    coupon.discountType === "PERCENTAGE"
      ? percentageOfMoney(eligibleSubtotal, coupon.discountValue.toString())
      : coupon.discountValue.toString();

  if (coupon.maxDiscountAmount && compareMoney(discount, coupon.maxDiscountAmount.toString()) > 0) {
    discount = coupon.maxDiscountAmount.toString();
  }
  if (compareMoney(discount, eligibleSubtotal) > 0) {
    discount = eligibleSubtotal;
  }
  return { discount, appliedCode: code, categorySlug: scopedCategory };
}

/**
 * Authoritative server-side payment confirmation inside a Prisma transaction.
 * Idempotent: verifying the same payment twice never duplicates supplier orders or double-transitions.
 */
export async function finalizeVerifiedPayment(input: {
  providerReference: string;
  provider: PaymentProviderKey;
  webhookVerified: boolean;
  sanitizedPayload?: Record<string, unknown>;
}) {
  const store = await getDefaultStore();

  const result = await db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { providerReference: input.providerReference },
      include: {
        order: {
          include: {
            items: {
              include: {
                variant: {
                  include: {
                    mappings: {
                      where: { isPrimary: true },
                      include: { supplierVariant: true, supplier: true },
                      take: 1,
                    },
                  },
                },
              },
            },
            supplierOrders: true,
          },
        },
      },
    });

    if (!payment) {
      throw new AppError("PAYMENT_NOT_FOUND", "Payment reference not found.", 404);
    }

    // Idempotent guard: already finalized
    if (payment.status === "SUCCESS") {
      return { alreadyProcessed: true, order: payment.order, payment };
    }

    const feeEstimate = estimatePaymentFee(input.provider, payment.amount.toString());

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "SUCCESS",
        webhookVerified: input.webhookVerified,
        verifiedAt: new Date(),
        feeEstimate,
        rawPayload: (input.sanitizedPayload ?? payment.rawPayload) as object,
      },
    });

    const nextOrderStatus = "SUPPLIER_ORDER_PENDING";
    const updatedOrder = await tx.order.update({
      where: { id: payment.orderId },
      data: { paymentStatus: "SUCCESS", status: nextOrderStatus },
    });

    await tx.orderStatusEvent.createMany({
      data: [
        {
          orderId: payment.orderId,
          fromStatus: "PENDING_PAYMENT",
          toStatus: "PAID",
          reason: `Payment verified server-side via ${input.provider}`,
        },
        {
          orderId: payment.orderId,
          fromStatus: "PAID",
          toStatus: nextOrderStatus,
          reason: "Awaiting administrator approval before supplier order submission",
        },
      ],
    });

    // Decrement reserved/local stock atomically
    for (const item of payment.order.items) {
      await tx.inventory.updateMany({
        where: { variantId: item.variantId, localStock: { gte: item.quantity } },
        data: { localStock: { decrement: item.quantity } },
      });
    }

    // Increment coupon usage
    if (payment.order.couponCode) {
      await tx.coupon.updateMany({
        where: { code: payment.order.couponCode },
        data: { usedCount: { increment: 1 } },
      });
    }

    // Create independent SupplierOrder in AWAITING_APPROVAL (never auto-purchasing!)
    if (payment.order.supplierOrders.length === 0) {
      const demoSupplier = await tx.supplier.findFirst({ where: { adapterKey: "mock" } });
      if (demoSupplier) {
        const count = await tx.supplierOrder.count();
        const supNum = `SUP-${50001 + count}`;
        let supSub = "0.00";
        let maxShip = "0.00";

        for (const item of payment.order.items) {
          const lineCost = multiplyMoneyByInt(item.supplierCostSnapshot.toString(), item.quantity);
          supSub = addMoney(supSub, lineCost);
          if (compareMoney(item.shippingCostSnapshot.toString(), maxShip) > 0) {
            maxShip = item.shippingCostSnapshot.toString();
          }
        }
        if (compareMoney(maxShip, "0.00") === 0) maxShip = "6.50";
        const supTotal = addMoney(supSub, maxShip);
        const profit = subtractMoney(subtractMoney(payment.order.totalAmount.toString(), supTotal), feeEstimate);

        await tx.order.update({
          where: { id: payment.orderId },
          data: { estimatedGrossProfit: profit },
        });

        const supOrder = await tx.supplierOrder.create({
          data: {
            supplierOrderNumber: supNum,
            orderId: payment.orderId,
            supplierId: demoSupplier.id,
            status: "AWAITING_APPROVAL",
            paymentStatus: "UNPAID",
            fulfilmentStatus: "PENDING_MANUAL_APPROVAL",
            shippingMethodCode: payment.order.shippingMethod === "EXPRESS" ? "MOCK-EXP" : "MOCK-STD",
            supplierSubtotal: supSub,
            supplierShippingCost: maxShip,
            supplierTotal: supTotal,
            currency: payment.order.currency,
            idempotencyKey: `supord-from-${payment.order.id}`,
            isDemo: demoSupplier.isDemo,
          },
        });

        for (const item of payment.order.items) {
          const primaryMap = item.variant.mappings[0];
          await tx.supplierOrderItem.create({
            data: {
              supplierOrderId: supOrder.id,
              orderItemId: item.id,
              supplierVariantId: primaryMap?.supplierVariantId ?? null,
              quantity: item.quantity,
              unitCost: item.supplierCostSnapshot,
              shippingCost: item.shippingCostSnapshot,
              currency: item.currency,
            },
          });
        }
      }
    }

    return { alreadyProcessed: false, order: updatedOrder, payment };
  });

  if (!result.alreadyProcessed) {
    // Dispatch confirmation email asynchronously (or inline-demo)
    await dispatchMiterlineJob({
      storeId: store.id,
      queueName: "notifications",
      payload: { orderId: result.order.id },
      idempotencyKey: `notif:order-confirmed:${result.order.id}`,
    }).catch((err) => console.error("Confirmation email dispatch failed:", err));

    await logAuditEvent({
      storeId: store.id,
      actorEmail: result.order.customerEmail,
      action: "PAYMENT_VERIFIED",
      entityType: "Order",
      entityId: result.order.id,
      after: { provider: input.provider, reference: input.providerReference, webhookVerified: input.webhookVerified },
    });
  }

  return result;
}
