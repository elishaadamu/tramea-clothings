import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { AppError } from "@tramea/shared";
import { getPaymentProvider, type PaymentProviderKey } from "@tramea/payments";
import { finalizeVerifiedPayment } from "@/lib/orders";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { reference?: string; provider?: PaymentProviderKey };
    const reference = body.reference?.trim();
    if (!reference) {
      return NextResponse.json({ error: "Payment reference is required." }, { status: 422 });
    }

    const payment = await db.payment.findUnique({ where: { providerReference: reference } });
    if (!payment) {
      return NextResponse.json({ error: "Payment reference not found." }, { status: 404 });
    }

    const providerKey = body.provider ?? payment.provider;
    const provider = getPaymentProvider(providerKey);
    const verified = await provider.verify(reference);

    if (!verified.verified) {
      return NextResponse.json(
        { error: "Payment could not be verified server-side.", status: verified.status },
        { status: 400 }
      );
    }

    const result = await finalizeVerifiedPayment({
      providerReference: reference,
      provider: providerKey,
      webhookVerified: false,
      sanitizedPayload: verified.sanitizedPayload,
    });

    return NextResponse.json({
      verified: true,
      alreadyProcessed: result.alreadyProcessed,
      orderNumber: result.order.orderNumber,
      status: result.order.status,
      totalAmount: result.order.totalAmount.toString(),
      currency: result.order.currency,
      isDemo: result.order.isDemo,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment verification failed" },
      { status: 500 }
    );
  }
}
