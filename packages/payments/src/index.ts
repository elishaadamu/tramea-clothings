import crypto from "node:crypto";
import { AppError, multiplyMoneyByFactor, addMoney, toMinorUnits } from "@tramea/shared";

export type PaymentProviderKey = "DEMO_SANDBOX" | "PAYSTACK" | "FLUTTERWAVE";

export interface InitializePaymentInput {
  orderNumber: string;
  amount: string;
  currency: string;
  customerEmail: string;
  customerName: string;
  callbackUrl: string;
  idempotencyKey: string;
  metadata?: Record<string, string>;
}

export interface InitializePaymentResult {
  provider: PaymentProviderKey;
  providerReference: string;
  authorizationUrl: string;
  mode: "SANDBOX" | "DEMO";
  feeEstimate: string;
}

export interface VerifyPaymentResult {
  verified: boolean;
  status: "SUCCESS" | "PENDING" | "FAILED";
  providerReference: string;
  amount: string;
  currency: string;
  feeEstimate: string;
  paidAt?: Date;
  sanitizedPayload: Record<string, unknown>;
}

export interface PaymentProvider {
  readonly key: PaymentProviderKey;
  readonly isConfigured: boolean;
  initialize(input: InitializePaymentInput): Promise<InitializePaymentResult>;
  verify(providerReference: string): Promise<VerifyPaymentResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean;
}

export function estimatePaymentFee(provider: PaymentProviderKey, amount: string): string {
  switch (provider) {
    case "PAYSTACK":
      return addMoney(multiplyMoneyByFactor(amount, "0.015"), "0.10");
    case "FLUTTERWAVE":
      return addMoney(multiplyMoneyByFactor(amount, "0.014"), "0.10");
    case "DEMO_SANDBOX":
      return addMoney(multiplyMoneyByFactor(amount, "0.029"), "0.30");
  }
}

export function computeHmacSha256(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function computeHmacSha512(payload: string, secret: string): string {
  return crypto.createHmac("sha512", secret).update(payload, "utf8").digest("hex");
}

export function timingSafeEqualHex(expected: string, actual: string): boolean {
  try {
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(actual, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Explicit local sandbox provider for end-to-end testing without external keys.
 * NEVER processes real money. Signs webhooks with WEBHOOK_SECRET.
 */
export class DemoSandboxPaymentProvider implements PaymentProvider {
  public readonly key: PaymentProviderKey = "DEMO_SANDBOX";
  public readonly isConfigured = true;
  private readonly webhookSecret: string;

  constructor(webhookSecret = process.env.WEBHOOK_SECRET ?? "tramea-local-dev-webhook-secret") {
    this.webhookSecret = webhookSecret;
  }

  async initialize(input: InitializePaymentInput): Promise<InitializePaymentResult> {
    const hash = crypto
      .createHash("sha256")
      .update(input.idempotencyKey)
      .digest("hex")
      .slice(0, 14)
      .toUpperCase();
    const providerReference = `DEMO-PAY-${hash}`;
    const sep = input.callbackUrl.includes("?") ? "&" : "?";
    return {
      provider: this.key,
      providerReference,
      authorizationUrl: `${input.callbackUrl}${sep}reference=${encodeURIComponent(providerReference)}&provider=DEMO_SANDBOX`,
      mode: "DEMO",
      feeEstimate: estimatePaymentFee(this.key, input.amount),
    };
  }

  async verify(providerReference: string): Promise<VerifyPaymentResult> {
    if (!providerReference.startsWith("DEMO-PAY-")) {
      return {
        verified: false,
        status: "FAILED",
        providerReference,
        amount: "0.00",
        currency: "USD",
        feeEstimate: "0.00",
        sanitizedPayload: { reason: "Invalid demo reference format" },
      };
    }
    return {
      verified: true,
      status: "SUCCESS",
      providerReference,
      amount: "0.00", // Caller reconciles authoritative order total from database
      currency: "USD",
      feeEstimate: "0.00",
      paidAt: new Date(),
      sanitizedPayload: { mode: "DEMO_SANDBOX", note: "Simulated test verification — zero charge" },
    };
  }

  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
    if (!signatureHeader) return false;
    const expected = computeHmacSha256(rawBody, this.webhookSecret);
    return timingSafeEqualHex(expected, signatureHeader);
  }

  signWebhookPayload(rawBody: string): string {
    return computeHmacSha256(rawBody, this.webhookSecret);
  }
}

/**
 * Paystack Sandbox Adapter.
 * Refuses live secret keys (sk_live_*) unless ENABLE_LIVE_PAYMENTS === "true".
 * Uses official documented endpoints only when a test secret key is configured.
 */
export class PaystackSandboxProvider implements PaymentProvider {
  public readonly key: PaymentProviderKey = "PAYSTACK";
  private readonly secretKey: string;

  constructor(secretKey = process.env.PAYSTACK_SECRET_KEY ?? "") {
    if (secretKey.startsWith("sk_live_") && process.env.ENABLE_LIVE_PAYMENTS !== "true") {
      throw new AppError(
        "LIVE_PAYMENTS_BLOCKED",
        "Live Paystack secret keys are blocked while ENABLE_LIVE_PAYMENTS is false.",
        403
      );
    }
    this.secretKey = secretKey;
  }

  get isConfigured(): boolean {
    return this.secretKey.startsWith("sk_test_");
  }

  async initialize(input: InitializePaymentInput): Promise<InitializePaymentResult> {
    if (!this.isConfigured) {
      throw new AppError(
        "PAYMENT_NOT_CONFIGURED",
        "Paystack sandbox key (sk_test_...) is not configured. Use Demo Sandbox Checkout or add test keys in server env.",
        503
      );
    }
    const minor = Number(toMinorUnits(input.amount));
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.customerEmail,
        amount: minor,
        currency: input.currency,
        reference: `TRM-PS-${input.orderNumber}-${input.idempotencyKey.slice(0, 8)}`,
        callback_url: input.callbackUrl,
        metadata: { orderNumber: input.orderNumber, ...input.metadata },
      }),
    });
    const json = (await res.json()) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; reference?: string };
    };
    if (!res.ok || !json.status || !json.data?.authorization_url || !json.data.reference) {
      throw new AppError("PAYSTACK_INIT_FAILED", json.message ?? "Paystack initialization failed", 502);
    }
    return {
      provider: this.key,
      providerReference: json.data.reference,
      authorizationUrl: json.data.authorization_url,
      mode: "SANDBOX",
      feeEstimate: estimatePaymentFee(this.key, input.amount),
    };
  }

  async verify(providerReference: string): Promise<VerifyPaymentResult> {
    if (!this.isConfigured) {
      throw new AppError("PAYMENT_NOT_CONFIGURED", "Paystack sandbox key is not configured.", 503);
    }
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(providerReference)}`,
      { headers: { Authorization: `Bearer ${this.secretKey}` } }
    );
    const json = (await res.json()) as {
      status?: boolean;
      data?: { status?: string; amount?: number; currency?: string; paid_at?: string; reference?: string };
    };
    const data = json.data;
    const paid = json.status && data?.status === "success";
    const amount = data?.amount ? (data.amount / 100).toFixed(2) : "0.00";
    return {
      verified: Boolean(paid),
      status: paid ? "SUCCESS" : data?.status === "failed" ? "FAILED" : "PENDING",
      providerReference,
      amount,
      currency: data?.currency ?? "USD",
      feeEstimate: estimatePaymentFee(this.key, amount),
      paidAt: data?.paid_at ? new Date(data.paid_at) : undefined,
      sanitizedPayload: { gatewayStatus: data?.status, currency: data?.currency, amount },
    };
  }

  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
    if (!this.isConfigured || !signatureHeader) return false;
    const expected = computeHmacSha512(rawBody, this.secretKey);
    return timingSafeEqualHex(expected, signatureHeader);
  }
}

/**
 * Flutterwave Sandbox Adapter.
 * Refuses live keys unless ENABLE_LIVE_PAYMENTS === "true".
 */
export class FlutterwaveSandboxProvider implements PaymentProvider {
  public readonly key: PaymentProviderKey = "FLUTTERWAVE";
  private readonly secretKey: string;
  private readonly webhookHash: string;

  constructor(
    secretKey = process.env.FLUTTERWAVE_SECRET_KEY ?? "",
    webhookHash = process.env.FLUTTERWAVE_WEBHOOK_HASH ?? ""
  ) {
    if (
      secretKey &&
      !secretKey.includes("TEST") &&
      process.env.ENABLE_LIVE_PAYMENTS !== "true"
    ) {
      throw new AppError(
        "LIVE_PAYMENTS_BLOCKED",
        "Live Flutterwave keys are blocked while ENABLE_LIVE_PAYMENTS is false.",
        403
      );
    }
    this.secretKey = secretKey;
    this.webhookHash = webhookHash;
  }

  get isConfigured(): boolean {
    return this.secretKey.includes("TEST");
  }

  async initialize(input: InitializePaymentInput): Promise<InitializePaymentResult> {
    if (!this.isConfigured) {
      throw new AppError(
        "PAYMENT_NOT_CONFIGURED",
        "Flutterwave sandbox key (FLWSECK_TEST-...) is not configured. Use Demo Sandbox Checkout or add test keys in server env.",
        503
      );
    }
    const txRef = `TRM-FLW-${input.orderNumber}-${input.idempotencyKey.slice(0, 8)}`;
    const res = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount: input.amount,
        currency: input.currency,
        redirect_url: input.callbackUrl,
        customer: { email: input.customerEmail, name: input.customerName },
        meta: { orderNumber: input.orderNumber },
      }),
    });
    const json = (await res.json()) as { status?: string; message?: string; data?: { link?: string } };
    if (!res.ok || json.status !== "success" || !json.data?.link) {
      throw new AppError("FLUTTERWAVE_INIT_FAILED", json.message ?? "Flutterwave init failed", 502);
    }
    return {
      provider: this.key,
      providerReference: txRef,
      authorizationUrl: json.data.link,
      mode: "SANDBOX",
      feeEstimate: estimatePaymentFee(this.key, input.amount),
    };
  }

  async verify(providerReference: string): Promise<VerifyPaymentResult> {
    if (!this.isConfigured) {
      throw new AppError("PAYMENT_NOT_CONFIGURED", "Flutterwave sandbox key is not configured.", 503);
    }
    const res = await fetch(
      `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(providerReference)}`,
      { headers: { Authorization: `Bearer ${this.secretKey}` } }
    );
    const json = (await res.json()) as {
      status?: string;
      data?: { status?: string; amount?: number; currency?: string; created_at?: string };
    };
    const data = json.data;
    const paid = json.status === "success" && data?.status === "successful";
    const amount = data?.amount !== undefined ? data.amount.toFixed(2) : "0.00";
    return {
      verified: Boolean(paid),
      status: paid ? "SUCCESS" : data?.status === "failed" ? "FAILED" : "PENDING",
      providerReference,
      amount,
      currency: data?.currency ?? "USD",
      feeEstimate: estimatePaymentFee(this.key, amount),
      paidAt: data?.created_at ? new Date(data.created_at) : undefined,
      sanitizedPayload: { gatewayStatus: data?.status, currency: data?.currency, amount },
    };
  }

  verifyWebhookSignature(_rawBody: string, signatureHeader: string | null): boolean {
    if (!this.webhookHash || !signatureHeader) return false;
    return timingSafeEqualHex(this.webhookHash, signatureHeader);
  }
}

export function getPaymentProvider(key: PaymentProviderKey): PaymentProvider {
  switch (key) {
    case "DEMO_SANDBOX":
      return new DemoSandboxPaymentProvider();
    case "PAYSTACK":
      return new PaystackSandboxProvider();
    case "FLUTTERWAVE":
      return new FlutterwaveSandboxProvider();
  }
}

export function getPaymentProviderStatuses() {
  const paystack = (() => {
    try {
      return new PaystackSandboxProvider().isConfigured;
    } catch {
      return false;
    }
  })();
  const flutterwave = (() => {
    try {
      return new FlutterwaveSandboxProvider().isConfigured;
    } catch {
      return false;
    }
  })();
  return [
    { key: "DEMO_SANDBOX" as const, label: "Demo Sandbox Checkout", configured: true, mode: "DEMO" as const },
    { key: "PAYSTACK" as const, label: "Paystack (Test Mode)", configured: paystack, mode: "SANDBOX" as const },
    { key: "FLUTTERWAVE" as const, label: "Flutterwave (Test Mode)", configured: flutterwave, mode: "SANDBOX" as const },
  ];
}
