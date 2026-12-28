"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { TrameaIcon } from "@tramea/ui";
import { authClient } from "@/lib/auth-client";
import { PasswordInput } from "@/components/password-input";
import { GoogleAuthButton } from "@/components/google-auth-button";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/account";
  return raw;
}

function formatOAuthError(code: string | null): string | null {
  if (!code) return null;
  const normalized = code.toLowerCase();
  if (normalized.includes("access_denied") || normalized.includes("cancel")) {
    return "Google sign-in was cancelled.";
  }
  if (normalized.includes("state_mismatch")) {
    return "Sign-in session expired. Please try again.";
  }
  if (normalized.includes("account_not_linked")) {
    return "An account already exists with this email. Please sign in with your password first.";
  }
  return "Could not complete Google sign-in. Please try again or use your email and password.";
}

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextUrl = sanitizeNextPath(sp.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(() => formatOAuthError(sp.get("error")));
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await authClient.signIn.email({ email, password });
      if (res.error) {
        setError(res.error.message ?? "Invalid email or password.");
        return;
      }
      router.push(nextUrl);
      router.refresh();
    } catch {
      setError("Could not sign in right now.");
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
        <h1 className="mt-6 font-serif text-3xl font-medium">Sign in</h1>
        <p className="mt-1 text-xs text-[#635a52]">Access your orders, wishlist, and saved addresses.</p>

        {error && (
          <div className="mt-5 border border-[#8b1e24] bg-[#f3e3e4] px-3.5 py-2.5 text-xs text-[#8b1e24]">
            {error}
          </div>
        )}

        <div className="mt-6">
          <GoogleAuthButton callbackURL={nextUrl} onError={setError} />
        </div>

        <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-[#786f66]">
          <span className="h-px flex-1 bg-[#e5ded3]" aria-hidden="true" />
          <span>or with email</span>
          <span className="h-px flex-1 bg-[#e5ded3]" aria-hidden="true" />
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <div className="flex justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                Password
              </label>
              <Link href="/forgot-password" className="text-[11px] text-[#6e542e] hover:underline">
                Forgot?
              </Link>
            </div>
            <PasswordInput
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-[#161311] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823] disabled:opacity-60"
          >
            {busy ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#635a52]">
          New to TRAMÉA?{" "}
          <Link href="/register" className="font-semibold text-[#161311] underline hover:text-[#a83823]">
            Create Account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-[#635a52]">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
