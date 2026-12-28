"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import {
  CONSENT_OPEN_EVENT,
  loadConsent,
  saveConsent,
  openConsentPreferences,
} from "@/lib/consent-store";

export function CookiePreferencesButton({
  className = "hover:text-white",
}: {
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={openConsentPreferences}
      className={className}
    >
      Cookie Preferences
    </button>
  );
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [personalization, setPersonalization] = useState(true);

  useEffect(() => {
    const existing = loadConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setPersonalization(existing.personalization);
    }

    function handleOpen() {
      const current = loadConsent();
      setPersonalization(current ? current.personalization : true);
      setPrefsOpen(true);
      setVisible(true);
    }

    window.addEventListener(CONSENT_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, handleOpen);
  }, []);

  if (!visible) return null;

  function applyChoice(allowPersonalization: boolean) {
    saveConsent(allowPersonalization);
    setPersonalization(allowPersonalization);
    setPrefsOpen(false);
    setVisible(false);
  }

  return (
    <div
      role="dialog"
      aria-label="Privacy and cookie preferences"
      aria-live="polite"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#3a312b] bg-[#161311] text-[#fbf9f6]"
    >
      <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 lg:px-10">
        {!prefsOpen ? (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <div className="flex items-start gap-3">
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-[#d6c4a4]"
                strokeWidth={1.5}
              />
              <div className="space-y-1 text-xs leading-relaxed text-[#ded5c8]">
                <p className="font-medium uppercase tracking-[0.16em] text-[#fbf9f6]">
                  Your Data Stays Safe With Us
                </p>
                <p className="max-w-3xl font-light">
                  We protect every session with encryption, never store raw card numbers, and never sell your personal information. Essential cookies keep your bag and sign-in working; optional personalization remembers your viewed pieces and currency preferences on this device.{" "}
                  <Link
                    href="/privacy-policy"
                    className="text-[#e8d9bf] underline underline-offset-4 hover:text-white"
                  >
                    Privacy Policy
                  </Link>{" "}
                  ·{" "}
                  <Link
                    href="/cookie-policy"
                    className="text-[#e8d9bf] underline underline-offset-4 hover:text-white"
                  >
                    Cookies
                  </Link>{" "}
                  ·{" "}
                  <Link
                    href="/terms"
                    className="text-[#e8d9bf] underline underline-offset-4 hover:text-white"
                  >
                    Terms
                  </Link>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
              <button
                type="button"
                onClick={() => setPrefsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#4a4038] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#e8d9bf] transition hover:border-[#d6c4a4] hover:text-white"
              >
                <SlidersHorizontal className="h-3 w-3" strokeWidth={1.5} />
                Customize
              </button>
              <button
                type="button"
                onClick={() => applyChoice(false)}
                className="rounded-md border border-[#f7f4ef]/45 px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#fbf9f6] transition hover:bg-[#fbf9f6] hover:text-[#161311]"
              >
                Reject Optional
              </button>
              <button
                type="button"
                onClick={() => applyChoice(true)}
                className="rounded-md bg-[#a83823] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#fbf9f6] transition hover:bg-[#8c2d1b]"
              >
                Accept All
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#d6c4a4]">
                  Manage Cookie Preferences
                </p>
                <p className="mt-1 text-xs font-light text-[#ded5c8]">
                  Choose which browser storage categories TRAMÉA may use on this device. You can update this anytime in the footer.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close preference panel"
                onClick={() => setPrefsOpen(false)}
                className="p-1 text-[#c7b9a4] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-[#3a312b] bg-[#211d1a] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#fbf9f6]">
                    Strictly Essential
                  </p>
                  <span className="rounded-full bg-[#2b241d] px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#d6c4a4]">
                    Always Active
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-light leading-relaxed text-[#c7b9a4]">
                  Required for secure sign-in sessions, shopping bag persistence, checkout protection, and remembering your cookie choice.
                </p>
              </div>

              <label className="flex cursor-pointer flex-col justify-between rounded-lg border border-[#3a312b] bg-[#211d1a] p-4 transition hover:border-[#8e6e3f]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#fbf9f6]">
                    Personalization &amp; Recommendations
                  </span>
                  <input
                    type="checkbox"
                    checked={personalization}
                    onChange={(e) => setPersonalization(e.target.checked)}
                    className="h-4 w-4 accent-[#a83823]"
                  />
                </div>
                <p className="mt-1.5 text-xs font-light leading-relaxed text-[#c7b9a4]">
                  Stored locally in your browser to highlight pieces you&apos;ve recently viewed or explored. Turning this off clears your local browsing picks immediately.
                </p>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => applyChoice(false)}
                className="rounded-md border border-[#f7f4ef]/45 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#fbf9f6] transition hover:bg-[#fbf9f6] hover:text-[#161311]"
              >
                Reject Optional
              </button>
              <button
                type="button"
                onClick={() => applyChoice(personalization)}
                className="rounded-md bg-[#a83823] px-5 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#fbf9f6] transition hover:bg-[#8c2d1b]"
              >
                Save Preferences
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
