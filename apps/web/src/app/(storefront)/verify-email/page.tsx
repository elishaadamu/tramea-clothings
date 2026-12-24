"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck, RefreshCw } from "lucide-react";
import { TrameaIcon } from "@tramea/ui";

function VerifyEmailForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const initialEmail = sp.get("email") ?? "";
  const sandboxHint = sp.get("sandbox") === "1";

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(initialEmail ? 45 : 0);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(
    sandboxHint
      ? {
          kind: "ok",
          text: "Verification code issued (SMTP is currently in sandbox log mode on this environment).",
        }
      : initialEmail
      ? { kind: "ok", text: `We sent a 6-digit verification code to ${initialEmail}.` }
      : null
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: code.trim() }),
      });
      const data = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) {
        setMsg({ kind: "err", text: data.error ?? "Invalid verification code." });
        return;
      }
      setVerified(true);
      window.setTimeout(() => {
        router.push("/account");
        router.refresh();
      }, 1200);
    } catch {
      setMsg({ kind: "err", text: "Network error while verifying code." });
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (!email.trim() || cooldown > 0 || resending) return;
    setResending(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json()) as {
        error?: string;
        alreadyVerified?: boolean;
        sandboxMode?: boolean;
        retryAfterSeconds?: number;
      };
      if (!res.ok) {
        if (data.retryAfterSeconds) setCooldown(data.retryAfterSeconds);
        setMsg({ kind: "err", text: data.error ?? "Could not resend code." });
        return;
      }
      if (data.alreadyVerified) {
        setVerified(true);
        return;
      }
      setCooldown(45);
      setMsg({
        kind: "ok",
        text: data.sandboxMode
          ? "New OTP issued (SMTP sandbox mode — check server notification logs)."
          : `A fresh 6-digit code was sent to ${email.trim()}.`,
      });
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[78vh] max-w-md flex-col justify-center px-6 py-16">
      <div className="border border-[#d6cec2] bg-white p-9 clip-corner-tr">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <TrameaIcon className="h-7 w-7" />
          <span className="font-serif text-2xl font-semibold tracking-[0.2em]">TRAMÉA</span>
        </Link>

        {verified ? (
          <div className="mt-6 space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#2f5d46]" />
            <h1 className="font-serif text-3xl font-medium">Email verified</h1>
            <p className="text-xs text-[#635a52]">
              Your account is confirmed. Redirecting to your dashboard...
            </p>
            <Link
              href="/account"
              className="block w-full bg-[#161311] py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef]"
            >
              Go to Account
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-6 flex items-center gap-2 text-[#a83823]">
              <MailCheck className="h-4 w-4" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                Email Verification
              </span>
            </div>
            <h1 className="mt-2 font-serif text-3xl font-medium">Enter 6-digit code</h1>
            <p className="mt-1 text-xs leading-relaxed text-[#635a52]">
              Check your inbox (and spam folder) for the one-time code. Codes expire after 15 minutes.
            </p>

            {msg && (
              <div
                className={`mt-4 border px-3.5 py-2.5 text-xs ${
                  msg.kind === "ok"
                    ? "border-[#2f5d46] bg-[#e5ece7] text-[#2f5d46]"
                    : "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
                }`}
              >
                {msg.text}
              </div>
            )}

            <form onSubmit={handleVerify} className="mt-5 space-y-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                  Account Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm focus:border-[#161311] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                  6-Digit OTP Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="• • • • • •"
                  className="mt-1 w-full border border-[#161311] bg-[#fbf9f6] px-3 py-3 text-center font-mono text-2xl font-bold tracking-[0.45em] text-[#161311] focus:border-[#a83823] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="w-full bg-[#a83823] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#8c2d1b] disabled:opacity-60"
              >
                {busy ? "Verifying..." : "Verify Email"}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-[#ede8df] pt-4 text-xs">
              <button
                type="button"
                disabled={cooldown > 0 || resending || !email.trim()}
                onClick={() => void handleResend()}
                className="inline-flex items-center gap-1.5 font-semibold text-[#161311] hover:text-[#a83823] disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${resending ? "animate-spin" : ""}`} />
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Code"}
              </button>
              <Link href="/account" className="text-[#635a52] underline hover:text-[#161311]">
                Skip for now
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-[#635a52]">Loading...</div>}>
      <VerifyEmailForm />
    </Suspense>
  );
}
