"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import type { ProductCardData } from "./product-card";
import { useCurrency } from "./currency-provider";
import { useAffinity } from "./affinity-provider";
import { PriceSkeleton } from "./skeleton";
import { isLightSwatch, resolveColorHex } from "@/lib/color-swatches";
import { formatNewArrivalTimeLeft } from "@/lib/new-arrival";

const DISMISSED_KEY = "tramea_new_modal_dismissed_at";
const LAST_INDEX_KEY = "tramea_new_modal_index";
const COOLDOWN_MS = 3 * 60 * 60 * 1000; // Re-open at most once every 3 hours after dismissal
const SHOW_DELAY_MS = 10000; // 10s after load so it never greets abruptly
const ROTATE_INTERVAL_MS = 6000; // Dynamically rotates to the next new arrival every 6s

const EXCLUDED_PREFIXES = [
  "/admin",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/checkout",
  "/unsubscribe",
  "/product/",
];

export function NewProductModal() {
  const pathname = usePathname();
  const { formatRange, currency, refreshing } = useCurrency();
  const { track } = useAffinity();
  const [items, setItems] = useState<ProductCardData[]>([]);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);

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
      // Never stack with NewsletterModal or PromoModal
      if (
        document.querySelector('[aria-labelledby="newsletter-modal-title"]') ||
        document.querySelector('[aria-labelledby="promo-modal-title"]')
      ) {
        return;
      }

      try {
        const res = await fetch("/api/products/new-spotlight", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { items?: ProductCardData[] };
        const fresh = Array.isArray(data.items) ? data.items : [];
        if (fresh.length === 0 || cancelled) return;

        // Re-check before presenting
        if (
          document.querySelector('[aria-labelledby="newsletter-modal-title"]') ||
          document.querySelector('[aria-labelledby="promo-modal-title"]')
        ) {
          return;
        }

        // Start on a different product each visit
        let startIdx = 0;
        try {
          const prev = Number(window.localStorage.getItem(LAST_INDEX_KEY) ?? "-1");
          startIdx = Number.isFinite(prev) ? (prev + 1) % fresh.length : 0;
          window.localStorage.setItem(LAST_INDEX_KEY, String(startIdx));
        } catch {
          startIdx = 0;
        }

        setItems(fresh);
        setIndex(startIdx);
        setOpen(true);
      } catch {
        // Silent fail — spotlight modal is optional
      }
    }, SHOW_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname]);

  // Dynamic auto-rotation across all products added in the last 48 hours
  useEffect(() => {
    if (!open || paused || items.length <= 1) return;
    const interval = window.setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % items.length;
        try {
          window.localStorage.setItem(LAST_INDEX_KEY, String(next));
        } catch {
          // Ignore storage restrictions
        }
        return next;
      });
    }, ROTATE_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [open, paused, items.length]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") dismiss();
      if (e.key === "ArrowLeft" && items.length > 1) {
        setIndex((prev) => (prev - 1 + items.length) % items.length);
      }
      if (e.key === "ArrowRight" && items.length > 1) {
        setIndex((prev) => (prev + 1) % items.length);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function dismiss() {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Ignore storage restrictions
    }
  }

  if (!open || items.length === 0) return null;

  const current = items[index % items.length]!;
  const priceLabel = formatRange(current.basePrice, current.maxPrice, current.currency);
  const priceLoading =
    priceLabel === null || (currency !== current.currency.toUpperCase() && refreshing);
  const timeLeftLabel = formatNewArrivalTimeLeft(current.createdAt);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-product-modal-title"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className="relative w-full max-w-[420px] overflow-hidden rounded-2xl border border-[#dfd7cb] bg-[#fbf9f6] text-[#161311]"
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close new arrival spotlight"
          className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#d6cec2] bg-[#fbf9f6] text-[#161311] transition hover:bg-[#161311] hover:text-[#fbf9f6]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.6} />
        </button>

        {/* Single-product uncut frame */}
        <Link
          href={`/product/${current.slug}`}
          onClick={() => {
            track("card_click", { id: current.id, categorySlug: current.categorySlug });
            dismiss();
          }}
          className="relative flex h-64 w-full items-center justify-center overflow-hidden bg-white p-4 sm:h-72"
        >
          <img
            src={current.primaryImage}
            alt={current.title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain transition duration-500 hover:scale-[1.03]"
          />
          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#161311] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.16em] text-[#fbf9f6]">
              <Sparkles className="h-2.5 w-2.5 text-[#d6c4a4]" strokeWidth={1.6} />
              Just In
            </span>
            {timeLeftLabel && (
              <span className="rounded-full bg-[#efeae1] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.12em] text-[#2b241d]">
                {timeLeftLabel}
              </span>
            )}
          </div>
        </Link>

        {/* Details & Controls */}
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8e6e3f]">
              {current.categoryName}
            </p>
            <h2
              id="new-product-modal-title"
              className="mt-1 line-clamp-2 font-serif text-2xl font-normal leading-snug text-[#161311]"
            >
              {current.title}
            </h2>
            <div className="mt-2.5 flex items-center justify-between gap-3">
              {priceLoading ? (
                <PriceSkeleton widthClass="w-20" />
              ) : (
                <span className="text-base font-normal tabular-nums text-[#161311]">
                  {priceLabel}
                </span>
              )}
              {current.colors.length > 0 && (
                <div className="flex items-center gap-1.5" aria-label="Available colours">
                  {current.colors.slice(0, 4).map((c) => {
                    const hex = resolveColorHex(c.name, c.hex);
                    return (
                      <span
                        key={c.name}
                        title={c.name}
                        className={`h-3 w-3 rounded-full border ${
                          isLightSwatch(hex) ? "border-[#635a52]" : "border-[#b5aa9a]"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={`/product/${current.slug}`}
              onClick={() => {
                track("card_click", { id: current.id, categorySlug: current.categorySlug });
                dismiss();
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#161311] px-5 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6] transition hover:bg-[#a83823]"
            >
              Shop This Piece
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
            {items.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous new arrival"
                  onClick={() => setIndex((prev) => (prev - 1 + items.length) % items.length)}
                  className="inline-flex h-10 w-9 items-center justify-center rounded-md border border-[#d6cec2] bg-white text-[#161311] hover:border-[#161311]"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.4} />
                </button>
                <button
                  type="button"
                  aria-label="Next new arrival"
                  onClick={() => setIndex((prev) => (prev + 1) % items.length)}
                  className="inline-flex h-10 w-9 items-center justify-center rounded-md border border-[#d6cec2] bg-white text-[#161311] hover:border-[#161311]"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.4} />
                </button>
              </div>
            )}
          </div>

          {items.length > 1 && (
            <div className="flex items-center justify-between pt-0.5 text-[10px] text-[#786f66]">
              <div className="flex items-center gap-1.5">
                {items.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`View new arrival ${idx + 1} of ${items.length}`}
                    onClick={() => setIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === index % items.length
                        ? "w-5 bg-[#161311]"
                        : "w-1.5 bg-[#d6cec2] hover:bg-[#8e6e3f]"
                    }`}
                  />
                ))}
              </div>
              <span className="tabular-nums">
                {(index % items.length) + 1} / {items.length} new in last 48h
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
