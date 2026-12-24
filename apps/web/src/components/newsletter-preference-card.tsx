"use client";

import React, { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { Skeleton } from "./skeleton";

const SUBSCRIBED_KEY = "tramea_newsletter_subscribed";
const DISMISSED_KEY = "tramea_newsletter_dismissed_at";

export function NewsletterPreferenceCard() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState<string>("");
  const [subscribed, setSubscribed] = useState(false);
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
          setEmail(data.email ?? "");
          setSubscribed(Boolean(data.subscribed));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function toggleSubscription() {
    if (!email || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      if (subscribed) {
        const res = await fetch("/api/newsletter", { method: "DELETE" });
        const data = (await res.json()) as { error?: string; message?: string };
        if (!res.ok) {
          setMsg({ kind: "err", text: data.error ?? "Could not unsubscribe." });
          return;
        }
        setSubscribed(false);
        try {
          window.localStorage.removeItem(SUBSCRIBED_KEY);
          window.localStorage.setItem(DISMISSED_KEY, String(Date.now()));
        } catch {
          // Ignore storage errors
        }
        setMsg({
          kind: "ok",
          text: data.message ?? "You have been unsubscribed from newsletter alerts.",
        });
      } else {
        const res = await fetch("/api/newsletter", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, source: "account" }),
        });
        const data = (await res.json()) as { error?: string; message?: string };
        if (!res.ok) {
          setMsg({ kind: "err", text: data.error ?? "Could not subscribe." });
          return;
        }
        setSubscribed(true);
        try {
          window.localStorage.setItem(SUBSCRIBED_KEY, "1");
        } catch {
          // Ignore storage errors
        }
        setMsg({ kind: "ok", text: data.message ?? "You're subscribed!" });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border border-[#e2dbd0] bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#8e6e3f]">
            <Mail className="h-3.5 w-3.5" strokeWidth={1.4} /> New Arrival Dispatches
          </h2>
          {loading ? (
            <div className="mt-3 space-y-2" aria-label="Loading newsletter preference">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
          ) : (
            <>
              <p className="mt-2 font-serif text-xl font-normal text-[#161311]">
                {subscribed ? "Subscribed to new arrival updates" : "Not subscribed"}
              </p>
              <p className="mt-1 text-xs font-light text-[#635a52]">
                {subscribed
                  ? `${email} receives quiet emails whenever new arrivals are published.`
                  : "Opt in to receive an email whenever new pieces launch."}
              </p>
            </>
          )}
        </div>

        {!loading && email && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void toggleSubscription()}
            className={`shrink-0 border px-5 py-2.5 text-[10px] font-normal uppercase tracking-[0.18em] transition disabled:opacity-60 ${
              subscribed
                ? "border-[#d6cec2] bg-white text-[#8b1e24] hover:border-[#8b1e24]"
                : "border-[#161311] bg-[#161311] text-[#fbf9f6] hover:bg-[#a83823]"
            }`}
          >
            {busy ? "Updating..." : subscribed ? "Unsubscribe" : "Subscribe"}
          </button>
        )}
      </div>

      {msg && (
        <p
          className={`mt-4 px-3.5 py-2 text-xs ${
            msg.kind === "ok"
              ? "bg-[#efeae1] text-[#2b241d]"
              : "bg-[#f3e3e4] text-[#8b1e24]"
          }`}
        >
          {msg.text}
        </p>
      )}
    </section>
  );
}
