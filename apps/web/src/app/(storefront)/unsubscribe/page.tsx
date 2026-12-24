"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { TrameaIcon } from "@tramea/ui";
import { Skeleton } from "@/components/skeleton";

export default function UnsubscribePage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    void fetch("/api/newsletter", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) return;
        const data = (await r.json()) as {
          signedIn?: boolean;
          email?: string;
          subscribed?: boolean;
        };
        if (data.signedIn) {
          setSignedIn(true);
          setAccountEmail(data.email ?? "");
          setSubscribed(Boolean(data.subscribed));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function unsubscribeSignedIn() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/newsletter", { method: "DELETE" });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setMsg({ kind: "err", text: data.error ?? "Unable to unsubscribe." });
        return;
      }
      setSubscribed(false);
      try {
        window.localStorage.removeItem("tramea_newsletter_subscribed");
        window.localStorage.setItem("tramea_newsletter_dismissed_at", String(Date.now()));
      } catch {
        // Ignore
      }
      setMsg({ kind: "ok", text: data.message ?? "You have been unsubscribed." });
    } finally {
      setBusy(false);
    }
  }

  async function requestGuestUnsubscribe(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/newsletter/unsubscribe-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: guestEmail.trim() }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setMsg({ kind: "err", text: data.error ?? "Could not send link." });
        return;
      }
      setMsg({ kind: "ok", text: data.message ?? "Check your email for the unsubscribe link." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-16">
      <div className="border border-[#e2dbd0] bg-white p-9">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <TrameaIcon className="h-7 w-7" />
          <span className="font-serif text-2xl font-normal tracking-[0.2em]">TRAMÉA</span>
        </Link>
        <h1 className="mt-5 font-serif text-3xl font-normal">Email Preferences</h1>

        {msg && (
          <p
            className={`mt-4 border px-3.5 py-2.5 text-xs ${
              msg.kind === "ok"
                ? "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
                : "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
            }`}
          >
            {msg.text}
          </p>
        )}

        {loading ? (
          <div className="mt-6 space-y-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : signedIn ? (
          <div className="mt-5 space-y-4">
            <p className="text-xs font-light leading-relaxed text-[#635a52]">
              Signed in as <span className="font-medium text-[#161311]">{accountEmail}</span>.{" "}
              {subscribed
                ? "You are currently subscribed to new arrival dispatches."
                : "You are not currently subscribed to newsletter alerts."}
            </p>
            {subscribed ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void unsubscribeSignedIn()}
                className="w-full border border-[#8b1e24] bg-white py-3 text-[11px] font-normal uppercase tracking-[0.18em] text-[#8b1e24] transition hover:bg-[#8b1e24] hover:text-white disabled:opacity-60"
              >
                {busy ? "Updating..." : "Unsubscribe Now"}
              </button>
            ) : (
              <Link
                href="/account/profile"
                className="block w-full bg-[#161311] py-3 text-center text-[11px] font-normal uppercase tracking-[0.18em] text-[#fbf9f6]"
              >
                Manage in Profile
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={requestGuestUnsubscribe} className="mt-5 space-y-4">
            <p className="text-xs font-light leading-relaxed text-[#635a52]">
              Enter your subscribed email and we will send a secure one-click unsubscribe link — or click the unsubscribe link at the bottom of any TRAMÉA newsletter email.
            </p>
            <input
              type="email"
              required
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full border border-[#b5aa9a] px-3 py-2.5 text-sm focus:border-[#161311] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#161311] py-3 text-[11px] font-normal uppercase tracking-[0.18em] text-[#fbf9f6] hover:bg-[#a83823] disabled:opacity-60"
            >
              {busy ? "Sending..." : "Send Unsubscribe Link"}
            </button>
          </form>
        )}

        <Link
          href="/"
          className="mt-6 block text-center text-xs font-light text-[#635a52] underline hover:text-[#161311]"
        >
          Return to Storefront
        </Link>
      </div>
    </div>
  );
}
