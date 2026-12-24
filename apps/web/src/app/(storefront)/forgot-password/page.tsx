"use client";

import React, { useState } from "react";
import Link from "next/link";
import { TrameaIcon } from "@tramea/ui";
import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const res = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo,
      });
      if (res.error) {
        setError(res.error.message ?? "Could not send password reset link.");
        return;
      }
      setSent(true);
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-6 py-16">
      <div className="border border-[#d6cec2] bg-white p-9 clip-corner-tr">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <TrameaIcon className="h-7 w-7" />
          <span className="font-serif text-2xl font-semibold tracking-[0.2em]">TRAMÉA</span>
        </Link>
        <h1 className="mt-5 font-serif text-3xl font-medium">Reset password</h1>

        {sent ? (
          <div className="mt-5 space-y-3 bg-[#e5ece7] p-4 text-xs leading-relaxed text-[#2f5d46]">
            <p>
              If <span className="font-mono font-semibold">{email}</span> matches a TRAMÉA account, we have issued a password reset link expiring in 60 minutes.
            </p>
            <p className="text-[11px]">
              Check your inbox and spam folder. (If SMTP is not yet enabled in this environment, the email event is recorded in the admin Notifications log.)
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <p className="text-xs text-[#635a52]">
              Enter your account email and we will send you a secure link to choose a new password.
            </p>
            {error && (
              <div className="border border-[#8b1e24] bg-[#f3e3e4] px-3.5 py-2.5 text-xs text-[#8b1e24]">
                {error}
              </div>
            )}
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full border border-[#b5aa9a] px-3 py-2.5 text-sm focus:border-[#161311] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#161311] py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823] disabled:opacity-60"
            >
              {busy ? "Sending..." : "Send Reset Link"}
            </button>
          </form>
        )}

        <Link href="/login" className="mt-6 block text-center text-xs text-[#635a52] underline hover:text-[#161311]">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
