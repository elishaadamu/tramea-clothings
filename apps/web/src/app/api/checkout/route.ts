import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { checkoutSchema } from "@tramea/validation";
import { addMoney, AppError, calculateOrderTax, compareMoney, multiplyMoneyByInt, subtractMoney } from "@tramea/shared";
import { getPaymentProvider } from "@tramea/payments";
import { getSessionContext } from "@/lib/auth";
import { getDefaultStore } from "@/lib/audit";
import { resolveCart } from "@/lib/cart";
import { computeCouponDiscount, generateNextOrderNumber } from "@/lib/orders";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please complete all required checkout fields." },
        { status: 422 }
      );
    }

    const data = parsed.data;

    // Idempotency guard: prevent duplicate orders on double-submit
    const existingOrder = await db.order.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      include: { payments: true },
    });
    if (existingOrder) {
      const payment = existingOrder.payments[0];
      return NextResponse.json({
        orderNumber: existingOrder.orderNumber,
        orderId: existingOrder.id,
        totalAmount: existingOrder.totalAmount.toString(),
        currency: existingOrder.currency,
        paymentReference: payment?.providerReference,
        provider: payment?.provider,
        duplicatePrevented: true,
      });
    }

    const store = await getDefaultStore();
    const settings = store.settings;
    const session = await getSessionContext();
    const { cart } = await resolveCart(false);

    if (!cart) {
      return NextResponse.json({ error: "Your shopping bag is empty." }, { status: 400 });
    }

    const cartItems = await db.cartItem.findMany({
      where: { cartId: cart.id },
      include: {
        variant: {
          include: {
            inventory: true,
            product: {
              include: {
                category: { select: { slug: true } },
                images: { orderBy: { sortOrder: "asc" }, take: 1 },
              },
            },
            mappings: { where: { isPrimary: true }, include: { supplierVariant: true }, take: 1 },
          },
        },
      },
    });
    if (cartItems.length === 0) {
      return NextResponse.json({ error: "Your shopping bag is empty." }, { status: 400 });
    }

    // Re-validate stock & authoritative pricing server-side (never trust client prices!)
    let subtotal = "0.00";
    const couponCartLines: Array<{ categorySlug: string; lineTotal: string }> = [];
    for (const item of cartItems) {
      const stock = item.variant.inventory?.localStock ?? 0;
      if (
        !item.variant.isActive ||
        item.variant.product.status !== "ACTIVE" ||
        item.variant.availabilityStatus === "OUT_OF_STOCK" ||
        stock < item.quantity
      ) {
        return NextResponse.json(
          {
            error: `"${item.variant.product.title} (${item.variant.title})" has insufficient stock (${stock} available).`,
          },
          { status: 409 }
        );
      }
      const lineTotal = multiplyMoneyByInt(item.variant.price.toString(), item.quantity);
      subtotal = addMoney(subtotal, lineTotal);
      couponCartLines.push({
        categorySlug: item.variant.product.category.slug,
        lineTotal,
      });
    }

    const couponRes = await computeCouponDiscount(data.couponCode, subtotal, couponCartLines);
    if (data.couponCode && couponRes.error) {
      return NextResponse.json({ error: couponRes.error }, { status: 422 });
    }

    const freeThresh = settings?.freeShippingThreshold.toString() ?? "180.00";
    const stdRate = settings?.standardShippingRate.toString() ?? "12.00";
    const expRate = settings?.expressShippingRate.toString() ?? "28.00";
    const shippingAmount =
      data.shippingMethod === "EXPRESS"
        ? expRate
        : compareMoney(subtotal, freeThresh) >= 0
        ? "0.00"
        : stdRate;

    const discountedSub = subtractMoney(subtotal, couponRes.discount);
    const taxCalc = calculateOrderTax(
      data.shippingAddress.country,
      discountedSub,
      settings?.taxRatePercent.toString() ?? "7.50"
    );
    const taxAmount = taxCalc.taxAmount;
    const totalAmount = addMoney(discountedSub, shippingAmount, taxAmount);

    // Ensure requested payment provider is allowed/configured
    const provider = getPaymentProvider(data.paymentProvider);
    if (!provider.isConfigured) {
      return NextResponse.json(
        {
          error: `${data.paymentProvider} sandbox keys are not configured in server environment. Please select Demo Sandbox Checkout to test the full flow.`,
        },
        { status: 503 }
      );
    }

    const orderNumber = await generateNextOrderNumber("ORD");
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    const initPayment = await provider.initialize({
      orderNumber,
      amount: totalAmount,
      currency: store.defaultCurrency,
      customerEmail: data.customerEmail,
      customerName: data.customerName,
      callbackUrl: `${appUrl}/checkout/confirm?order=${encodeURIComponent(orderNumber)}`,
      idempotencyKey: data.idempotencyKey,
      metadata: { storeSlug: store.slug },
    });

    const createdOrder = await db.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          storeId: store.id,
          orderNumber,
          userId: session?.userId ?? null,
          customerName: data.customerName,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
          status: "PENDING_PAYMENT",
          paymentStatus: "INITIATED",
          currency: store.defaultCurrency,
          subtotal,
          discountAmount: couponRes.discount,
          shippingAmount,
          taxAmount,
          totalAmount,
          couponCode: couponRes.appliedCode,
          shippingMethod: data.shippingMethod,
          shippingAddress: data.shippingAddress,
          notes: data.notes || null,
          idempotencyKey: data.idempotencyKey,
          isDemo: data.paymentProvider === "DEMO_SANDBOX",
        },
      });

      for (const item of cartItems) {
        const unitPrice = item.variant.price.toString();
        const mapping = item.variant.mappings[0];
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: item.variant.productId,
            variantId: item.variantId,
            sku: item.variant.sku,
            productTitle: item.variant.product.title,
            variantLabel: item.variant.title,
            imageUrl: item.variant.product.images[0]?.url ?? null,
            quantity: item.quantity,
            unitPrice,
            lineTotal: multiplyMoneyByInt(unitPrice, item.quantity),
            supplierCostSnapshot: mapping?.supplierVariant.costPrice ?? "0.00",
            shippingCostSnapshot: mapping?.supplierVariant.shippingCost ?? "0.00",
            currency: store.defaultCurrency,
          },
        });
      }

      await tx.orderStatusEvent.create({
        data: {
          orderId: order.id,
          fromStatus: null,
          toStatus: "PENDING_PAYMENT",
          actorId: session?.userId ?? null,
          reason: `Checkout started (${data.paymentProvider})`,
        },
      });

      await tx.payment.create({
        data: {
          orderId: order.id,
          provider: data.paymentProvider,
          providerReference: initPayment.providerReference,
          idempotencyKey: `pay-${data.idempotencyKey}`,
          status: "INITIATED",
          amount: totalAmount,
          currency: store.defaultCurrency,
          feeEstimate: initPayment.feeEstimate,
          rawPayload: { mode: initPayment.mode },
        },
      });

      // Clear cart after pending order created so double-click won't re-add
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      // Automatically save new delivery address & phone to signed-in user's account for future orders
      if (session?.userId && (body as { saveAddress?: boolean }).saveAddress !== false) {
        const existingAddresses = await tx.address.findMany({
          where: { userId: session.userId },
          select: { id: true, line1: true, city: true, country: true, isDefaultShipping: true },
        });
        const norm = (s: string) => s.trim().toLowerCase();
        const duplicate = existingAddresses.find(
          (a) =>
            norm(a.line1) === norm(data.shippingAddress.line1) &&
            norm(a.city) === norm(data.shippingAddress.city) &&
            norm(a.country) === norm(data.shippingAddress.country)
        );
        if (!duplicate) {
          const isFirst = existingAddresses.length === 0;
          await tx.address.create({
            data: {
              userId: session.userId,
              label: isFirst ? "Primary Home" : `Saved (${data.shippingAddress.city})`,
              recipientName: data.customerName,
              phone: data.customerPhone,
              line1: data.shippingAddress.line1,
              line2: data.shippingAddress.line2 || null,
              city: data.shippingAddress.city,
              state: data.shippingAddress.state,
              postalCode: data.shippingAddress.postalCode || null,
              country: data.shippingAddress.country,
              isDefaultShipping: isFirst,
              isDefaultBilling: isFirst,
            },
          });
        }
        const userRec = await tx.user.findUnique({
          where: { id: session.userId },
          select: { phone: true },
        });
        if (!userRec?.phone && data.customerPhone.trim()) {
          await tx.user.update({
            where: { id: session.userId },
            data: { phone: data.customerPhone.trim() },
          });
        }
      }

      return order;
    });

    return NextResponse.json(
      {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        totalAmount: createdOrder.totalAmount.toString(),
        currency: createdOrder.currency,
        provider: data.paymentProvider,
        paymentReference: initPayment.providerReference,
        authorizationUrl: initPayment.authorizationUrl,
        mode: initPayment.mode,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed" },
      { status: 500 }
    );
  }
}
