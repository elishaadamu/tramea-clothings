"use client";

import React, { useState } from "react";
import Link from "next/link";
import { TrameaIcon } from "@tramea/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSent(true);
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-6 py-16">
      <div className="border border-[#d6cec2] bg-white p-9">
        <TrameaIcon className="h-7 w-7" />
        <h1 className="mt-5 font-serif text-3xl font-medium">Reset password</h1>
        {sent ? (
          <div className="mt-5 bg-[#e5ece7] p-4 text-xs leading-relaxed text-[#2f5d46]">
            In sandbox mode, live SMTP dispatch is disabled. If <span className="font-mono">{email}</span> matches an account, a reset link would be sent via the configured email adapter.
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <p className="text-xs text-[#635a52]">Enter your account email and we will issue reset instructions.</p>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
            <button type="submit" className="w-full bg-[#161311] py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef]">
              Send Reset Link
            </button>
          </form>
        )}
        <Link href="/login" className="mt-6 block text-center text-xs text-[#635a52] underline">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
