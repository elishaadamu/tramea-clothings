"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TrameaIcon } from "@tramea/ui";
import { authClient } from "@/lib/auth-client";
import { PasswordInput } from "@/components/password-input";
import { GoogleAuthButton } from "@/components/google-auth-button";

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: "", score: 0, color: "#d6cec2" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++;
  if (score <= 1) return { label: "Weak", score: 1, color: "#8b1e24" };
  if (score === 2) return { label: "Fair", score: 2, color: "#7c4f0b" };
  if (score === 3) return { label: "Good", score: 3, color: "#6e542e" };
  return { label: "Strong", score: 4, color: "#2b241d" };
}

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const strength = getPasswordStrength(password);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await authClient.signUp.email({ name, email, password });
      if (res.error) {
        setError(res.error.message ?? "Could not create account.");
        return;
      }
      let sandboxFlag = "";
      try {
        const otpRes = await fetch("/api/auth/otp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        });
        if (otpRes.ok) {
          const otpData = (await otpRes.json()) as { sandboxMode?: boolean };
          if (otpData.sandboxMode) sandboxFlag = "&sandbox=1";
        }
      } catch {
        // User can resend from /verify-email
      }
      router.push(`/verify-email?email=${encodeURIComponent(email.trim())}${sandboxFlag}`);
      router.refresh();
    } catch {
      setError("Registration failed — please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[82vh] max-w-md flex-col justify-center px-6 py-16">
      <div className="border border-[#e2dbd0] bg-white p-9">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <TrameaIcon className="h-7 w-7" />
          <span className="font-serif text-2xl font-semibold tracking-[0.2em]">TRAMÉA</span>
        </Link>
        <h1 className="mt-6 font-serif text-3xl font-medium">Create account</h1>
        <p className="mt-1 text-xs text-[#635a52]">Save pieces, manage addresses, and follow every dispatch.</p>

        {error && (
          <div className="mt-5 border border-[#8b1e24] bg-[#f3e3e4] px-3.5 py-2.5 text-xs text-[#8b1e24]">
            {error}
          </div>
        )}

        <div className="mt-6">
          <GoogleAuthButton callbackURL="/account" label="Sign up with Google" onError={setError} />
        </div>

        <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-[#786f66]">
          <span className="h-px flex-1 bg-[#e5ded3]" aria-hidden="true" />
          <span>or with email</span>
          <span className="h-px flex-1 bg-[#e5ded3]" aria-hidden="true" />
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">Full Name</label>
            <input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm focus:border-[#161311] focus:outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">Email</label>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm focus:border-[#161311] focus:outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">Password (min 8 chars)</label>
            <PasswordInput
              minLength={8}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {password && (
              <div className="mt-2 space-y-1">
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className="h-1 block"
                      style={{ backgroundColor: step <= strength.score ? strength.color : "#ede8df" }}
                    />
                  ))}
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em]" style={{ color: strength.color }}>
                  Strength: {strength.label}
                </p>
              </div>
            )}
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">Confirm Password</label>
            <PasswordInput
              minLength={8}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-[#a83823] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#8c2d1b] disabled:opacity-60"
          >
            {busy ? "Creating..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#635a52]">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#161311] underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
