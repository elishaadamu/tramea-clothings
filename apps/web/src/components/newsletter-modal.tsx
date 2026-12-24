"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Mail, X } from "lucide-react";
import { TrameaIcon } from "@tramea/ui";

const DISMISSED_KEY = "tramea_newsletter_dismissed_at";
const SUBSCRIBED_KEY = "tramea_newsletter_subscribed";
const COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2 hours
const SHOW_DELAY_MS = 6000; // Friendly 6-second arrival pause

const EXCLUDED_PREFIXES = [
  "/admin",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/checkout",
];

export function NewsletterModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      setOpen(false);
      return;
    }

    try {
      if (window.localStorage.getItem(SUBSCRIBED_KEY) === "1") return;
      const lastDismissed = Number(window.localStorage.getItem(DISMISSED_KEY) ?? "0");
      if (lastDismissed > 0 && Date.now() - lastDismissed < COOLDOWN_MS) {
        return;
      }
    } catch {
      return;
    }

    const timer = window.setTimeout(() => {
      setOpen(true);
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  function dismiss() {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  }

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source: "modal" }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setMsg({ kind: "err", text: data.error ?? "Unable to subscribe right now." });
        return;
      }
      try {
        window.localStorage.setItem(SUBSCRIBED_KEY, "1");
      } catch {
        // Ignore storage errors
      }
      setMsg({
        kind: "ok",
        text: data.message ?? "You're on the private list for new arrivals.",
      });
      window.setTimeout(() => setOpen(false), 1800);
    } catch {
      setMsg({ kind: "err", text: "Network error — please try again." });
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="newsletter-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="relative w-full max-w-md overflow-hidden border border-[#161311] bg-[#fbf9f6] p-8 clip-corner-tr">
        {/* Solid architectural corner accent */}
        <div
          className="pointer-events-none absolute -right-8 -top-2 h-2.5 w-28 rotate-45 bg-[#a83823]"
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close newsletter invitation"
          className="absolute right-4 top-4 p-1.5 text-[#635a52] transition hover:text-[#161311]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <TrameaIcon className="h-7 w-7" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#a83823]">
            Private Dispatches
          </span>
        </div>

        <h2
          id="newsletter-modal-title"
          className="mt-4 font-serif text-3xl font-medium leading-tight text-[#161311]"
        >
          First look at every new arrival.
        </h2>
        <p className="mt-2.5 text-xs leading-relaxed text-[#635a52]">
          Receive a quiet email whenever fresh ready-to-wear, silk intimates, virgin hair, jewelry, or accessories drop at TRAMÉA. No spam — unsubscribe anytime.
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

        {msg?.kind !== "ok" && (
          <form onSubmit={subscribe} className="mt-5 space-y-3">
            <div className="flex items-center border border-[#b5aa9a] bg-white px-3 py-2.5">
              <Mail className="mr-2 h-4 w-4 shrink-0 text-[#635a52]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address for new listing alerts"
                className="w-full bg-transparent text-sm text-[#161311] placeholder:text-[#635a52] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#161311] py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f7f4ef] transition hover:bg-[#a83823] disabled:opacity-60"
            >
              {busy ? "Subscribing..." : "Notify Me of New Pieces"}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={dismiss}
          className="mt-4 block w-full text-center text-[11px] text-[#635a52] underline hover:text-[#161311]"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}
