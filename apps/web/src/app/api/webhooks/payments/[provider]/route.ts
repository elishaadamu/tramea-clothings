import { NextResponse } from "next/server";
import { getPaymentProvider, type PaymentProviderKey } from "@tramea/payments";
import { finalizeVerifiedPayment } from "@/lib/orders";

export async function POST(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider: rawProvider } = await context.params;
    const upper = rawProvider.toUpperCase();
    const providerKey: PaymentProviderKey | null =
      upper === "PAYSTACK"
        ? "PAYSTACK"
        : upper === "FLUTTERWAVE"
        ? "FLUTTERWAVE"
        : upper === "DEMO_SANDBOX" || upper === "DEMO"
        ? "DEMO_SANDBOX"
        : null;

    if (!providerKey) {
      return NextResponse.json({ error: "Unknown payment provider" }, { status: 404 });
    }

    const rawBody = await req.text();
    const signature =
      req.headers.get("x-paystack-signature") ??
      req.headers.get("verif-hash") ??
      req.headers.get("x-tramea-signature");

    const provider = getPaymentProvider(providerKey);
    if (!provider.verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const parsed = JSON.parse(rawBody) as {
      event?: string;
      data?: { reference?: string; tx_ref?: string; status?: string };
      reference?: string;
    };
    const reference = parsed.data?.reference ?? parsed.data?.tx_ref ?? parsed.reference;
    if (!reference) {
      return NextResponse.json({ ok: true, ignored: "No transaction reference in payload" });
    }

    const result = await finalizeVerifiedPayment({
      providerReference: reference,
      provider: providerKey,
      webhookVerified: true,
      sanitizedPayload: { webhookEvent: parsed.event ?? "verified", reference },
    });

    return NextResponse.json({
      ok: true,
      alreadyProcessed: result.alreadyProcessed,
      orderNumber: result.order.orderNumber,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook processing failed" },
      { status: 500 }
    );
  }
}
