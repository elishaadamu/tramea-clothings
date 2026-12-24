import crypto from "node:crypto";
import { db } from "@tramea/database";
import { getEmailAdapter, renderEmailOtpEmail } from "@tramea/notifications";

const OTP_PREFIX = "email-otp:";
const OTP_TTL_MS = 15 * 60 * 1000; // 15 minutes
const RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
const MAX_VERIFY_ATTEMPTS = 5;

function hashOtp(email: string, code: string): string {
  const secret = process.env.BETTER_AUTH_SECRET ?? "tramea-otp-dev-salt";
  return crypto
    .createHash("sha256")
    .update(`${secret}:${email.toLowerCase()}:${code}`)
    .digest("hex");
}

function getAppUrl(): string {
  return (
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000"
  );
}

export async function issueEmailOtp(rawEmail: string): Promise<{
  sent: boolean;
  status: "SENT" | "LOGGED_SANDBOX" | "FAILED" | "COOLDOWN" | "ALREADY_VERIFIED" | "NO_ACCOUNT";
  retryAfterSeconds?: number;
}> {
  const email = rawEmail.trim().toLowerCase();
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, emailVerified: true },
  });
  if (!user) return { sent: false, status: "NO_ACCOUNT" };
  if (user.emailVerified) return { sent: false, status: "ALREADY_VERIFIED" };

  const identifier = `${OTP_PREFIX}${email}`;
  const existing = await db.verification.findFirst({
    where: { identifier },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    const elapsed = Date.now() - existing.createdAt.getTime();
    if (elapsed < RESEND_COOLDOWN_MS) {
      return {
        sent: false,
        status: "COOLDOWN",
        retryAfterSeconds: Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000),
      };
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const digest = hashOtp(email, code);

  await db.verification.deleteMany({ where: { identifier } });
  await db.verification.create({
    data: {
      identifier,
      value: `${digest}:0`,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });

  const rendered = renderEmailOtpEmail({
    name: user.name || "Client",
    otpCode: code,
    expiresMinutes: 15,
    appUrl: getAppUrl(),
  });
  const adapter = getEmailAdapter();
  const result = await adapter.send({
    to: user.email,
    subject: rendered.subject,
    html: rendered.html,
    templateKey: "email-otp",
  });

  try {
    const store = await db.store.findUnique({
      where: { slug: "tramea" },
      select: { id: true },
    });
    if (store) {
      // Security: never log the plain 6-digit OTP code or htmlPreview in Notifications.
      await db.notification.create({
        data: {
          storeId: store.id,
          recipient: user.email,
          channel: "EMAIL",
          templateKey: "email-otp",
          subject: "Account verification code sent",
          status:
            result.status === "SENT"
              ? "SENT"
              : result.status === "FAILED"
              ? "FAILED"
              : "LOGGED_SANDBOX",
          metadata: {
            provider: result.provider,
            messageId: result.messageId,
            error: result.error ?? null,
          },
          sentAt: result.status === "SENT" ? new Date() : null,
        },
      });
    }
  } catch {
    // Non-fatal logging failure
  }

  return { sent: result.status !== "FAILED", status: result.status };
}

export async function verifyEmailOtp(
  rawEmail: string,
  rawCode: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.replace(/\D/g, "").trim();

  if (code.length !== 6) {
    return { ok: false, error: "Enter the 6-digit verification code." };
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, emailVerified: true },
  });
  if (!user) {
    return { ok: false, error: "Invalid verification code or email." };
  }
  if (user.emailVerified) {
    return { ok: true };
  }

  const identifier = `${OTP_PREFIX}${email}`;
  const record = await db.verification.findFirst({
    where: { identifier },
    orderBy: { createdAt: "desc" },
  });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) await db.verification.deleteMany({ where: { identifier } });
    return { ok: false, error: "Code expired. Request a new 6-digit code." };
  }

  const [storedDigest = "", attemptsStr = "0"] = record.value.split(":");
  const attempts = Number(attemptsStr) || 0;
  if (attempts >= MAX_VERIFY_ATTEMPTS) {
    await db.verification.deleteMany({ where: { identifier } });
    return { ok: false, error: "Too many incorrect attempts. Request a new code." };
  }

  const incomingDigest = hashOtp(email, code);
  const storedBuf = Buffer.from(storedDigest, "hex");
  const incomingBuf = Buffer.from(incomingDigest, "hex");
  const matches =
    storedBuf.length === incomingBuf.length &&
    crypto.timingSafeEqual(storedBuf, incomingBuf);

  if (!matches) {
    await db.verification.update({
      where: { id: record.id },
      data: { value: `${storedDigest}:${attempts + 1}` },
    });
    const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - (attempts + 1));
    return {
      ok: false,
      error:
        remaining > 0
          ? `Incorrect code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
          : "Too many incorrect attempts. Request a new code.",
    };
  }

  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    }),
    db.verification.deleteMany({ where: { identifier } }),
  ]);

  return { ok: true };
}
