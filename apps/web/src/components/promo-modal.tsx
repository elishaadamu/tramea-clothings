"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Copy, X } from "lucide-react";
import type { PublicPromoCode } from "./promo-banner-codes";

const DISMISSED_KEY = "tramea_promo_dismissed_at";
const COOLDOWN_MS = 4 * 60 * 60 * 1000; // Show occasionally — 4-hour cooldown after dismiss
const SHOW_DELAY_MS = 14000; // Polite 14s pause so it never greets aggressively or stacks with newsletter

const EXCLUDED_PREFIXES = [
  "/admin",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/checkout",
  "/unsubscribe",
];

export function PromoModal() {
  const pathname = usePathname();
  const [promo, setPromo] = useState<PublicPromoCode | null>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      setOpen(false);
      return;
    }

    try {
      const lastDismissed = Number(window.localStorage.getItem(DISMISSED_KEY) ?? "0");
      if (lastDismissed > 0 && Date.now() - lastDismissed < COOLDOWN_MS) {
        return;
      }
    } catch {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      // Never stack on top of the newsletter modal if it is currently open
      if (document.querySelector('[aria-labelledby="newsletter-modal-title"]')) {
        return;
      }
      try {
        const res = await fetch("/api/coupons/featured", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { promos?: PublicPromoCode[] };
        const featured = data.promos?.[0];
        if (!featured || cancelled) return;
        // Re-check right before opening
        if (document.querySelector('[aria-labelledby="newsletter-modal-title"]')) {
          return;
        }
        setPromo(featured);
        setOpen(true);
      } catch {
        // Silent fail — promo modal is strictly optional
      }
    }, SHOW_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname]);

  function dismiss() {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  }

  function copyCode() {
    if (!promo) return;
    void navigator.clipboard?.writeText(promo.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  if (!open || !promo) return null;

  const valueLabel =
    promo.discountType === "PERCENTAGE"
      ? `${Number(promo.discountValue)}% OFF`
      : `$${Number(promo.discountValue).toFixed(0)} OFF`;
  const minNum = Number(promo.minOrderAmount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="relative w-full max-w-md border border-[#d6cec2] bg-[#fbf9f6] p-8 text-center sm:p-10">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close offer modal"
          className="absolute right-4 top-4 p-1.5 text-[#635a52] transition hover:text-[#161311]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>

        <p className="text-[10px] font-normal uppercase tracking-[0.28em] text-[#a83823]">
          {promo.categoryName ? `Exclusive Offer · ${promo.categoryName}` : "Exclusive Offer"}
        </p>
        <h2
          id="promo-modal-title"
          className="mt-3 font-serif text-4xl font-normal text-[#161311]"
        >
          {valueLabel}
        </h2>
        <p className="mt-2.5 text-sm font-light leading-relaxed text-[#635a52]">
          {promo.description?.trim() ||
            (promo.categoryName
              ? `Enjoy this privilege on ${promo.categoryName} pieces.`
              : "Enjoy a quiet privilege on your next TRAMÉA order.")}
        </p>
        {(minNum > 0 || promo.expiresAt) && (
          <p className="mt-1.5 text-[11px] font-light text-[#786f66]">
            {minNum > 0 ? `Orders $${minNum.toFixed(0)}+` : ""}
            {minNum > 0 && promo.expiresAt ? " · " : ""}
            {promo.expiresAt
              ? `Valid through ${new Date(promo.expiresAt).toLocaleDateString()}`
              : ""}
          </p>
        )}

        <button
          type="button"
          onClick={copyCode}
          className="mt-6 flex w-full items-center justify-center gap-3 border border-dashed border-[#8e6e3f] bg-[#f3efe8] px-5 py-3.5 transition hover:border-[#161311]"
        >
          <span className="font-mono text-sm tracking-[0.2em] text-[#161311]">
            {promo.code}
          </span>
          {copied ? (
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[#5c4628]">
              <Check className="h-3.5 w-3.5" /> Copied
            </span>
          ) : (
            <Copy className="h-3.5 w-3.5 text-[#8e6e3f]" strokeWidth={1.4} />
          )}
        </button>

        <Link
          href={promo.categorySlug ? `/category/${promo.categorySlug}` : "/shop"}
          onClick={dismiss}
          className="mt-4 block w-full bg-[#161311] py-3.5 text-[11px] font-normal uppercase tracking-[0.22em] text-[#fbf9f6] transition hover:bg-[#a83823]"
        >
          {promo.categoryName ? `Shop ${promo.categoryName}` : "Shop Collection"}
        </Link>

        <button
          type="button"
          onClick={dismiss}
          className="mt-3 text-[11px] font-light text-[#635a52] underline hover:text-[#161311]"
        >
          Continue browsing
        </button>
      </div>
    </div>
  );
}
