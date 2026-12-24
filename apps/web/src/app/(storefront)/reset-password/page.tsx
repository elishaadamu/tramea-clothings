"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TrameaIcon } from "@tramea/ui";
import { authClient } from "@/lib/auth-client";
import { PasswordInput } from "@/components/password-input";

function ResetPasswordForm() {
  const sp = useSearchParams();
  const token = sp.get("token") ?? "";
  const urlError = sp.get("error");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError ? "This reset link is invalid or has expired. Please request a new one." : null
  );
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Reset token is missing. Please request a fresh password reset email.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await authClient.resetPassword({
        newPassword,
        token,
      });
      if (res.error) {
        setError(res.error.message ?? "Could not reset password. The link may have expired.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error while resetting password.");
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
        <h1 className="mt-5 font-serif text-3xl font-medium">Choose new password</h1>

        {done ? (
          <div className="mt-5 space-y-4">
            <div className="bg-[#e5ece7] p-4 text-xs leading-relaxed text-[#2f5d46]">
              Your password has been updated. You can now sign in with your new password.
            </div>
            <Link
              href="/login"
              className="block w-full bg-[#161311] py-3 text-center text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823]"
            >
              Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="border border-[#8b1e24] bg-[#f3e3e4] px-3.5 py-2.5 text-xs text-[#8b1e24]">
                {error}
              </div>
            )}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                New Password (min 8 chars)
              </label>
              <PasswordInput
                minLength={8}
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                Confirm New Password
              </label>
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
              disabled={busy || !token}
              className="w-full bg-[#a83823] py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#8c2d1b] disabled:opacity-60"
            >
              {busy ? "Updating..." : "Update Password"}
            </button>
            {!token && (
              <Link
                href="/forgot-password"
                className="block text-center text-xs font-semibold text-[#a83823] underline"
              >
                Request a new reset link
              </Link>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-[#635a52]">Loading...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
