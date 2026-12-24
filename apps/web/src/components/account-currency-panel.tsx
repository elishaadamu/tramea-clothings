"use client";

import React from "react";
import { Globe, RefreshCw } from "lucide-react";
import { DISPLAY_CURRENCY_META, formatMoney } from "@tramea/shared";
import { useCurrency } from "./currency-provider";
import { PriceSkeleton, Skeleton } from "./skeleton";

export function AccountCurrencyPanel() {
  const {
    currency,
    setCurrency,
    resetToAutoCurrency,
    detectedCountry,
    detectedCurrency,
    isAutoDetected,
    currencies,
    rates,
    ratesLoaded,
    rateInfo,
    refreshing,
    refreshRates,
    format,
  } = useCurrency();

  const loadingFx = !ratesLoaded || !rates || refreshing;

  const lastCheckedLabel = rateInfo.fetchedAt
    ? new Date(rateInfo.fetchedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;

  const exampleFormatted = format("100.00", "USD");

  return (
    <section className="border border-[#e2dbd0] bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ece6dc] pb-5">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#8e6e3f]">
            <Globe className="h-3.5 w-3.5" strokeWidth={1.4} /> Currency &amp; Live Exchange Rates
          </p>
          <h2 className="mt-1.5 font-serif text-2xl font-normal text-[#161311]">
            Display Currency Preferences
          </h2>
          <p className="mt-1 text-xs font-light text-[#635a52]">
            Switch instantly between supported currencies — every price across the storefront, bag, and wishlist updates with live FX rates.
          </p>
        </div>
        <button
          type="button"
          disabled={refreshing}
          onClick={() => void refreshRates(true)}
          className="inline-flex items-center gap-1.5 border border-[#161311] bg-white px-4 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#161311] transition hover:bg-[#161311] hover:text-[#fbf9f6] disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.5} />
          {refreshing ? "Refreshing..." : "Refresh Rates"}
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="account-currency-select"
                className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#635a52]"
              >
                Active Currency
              </label>
              {isAutoDetected ? (
                <span className="text-[10px] font-light text-[#8e6e3f]">
                  {detectedCountry
                    ? `Auto (${detectedCountry} → ${detectedCurrency})`
                    : "Auto (USD default)"}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={resetToAutoCurrency}
                  className="text-[10px] font-normal uppercase tracking-[0.12em] text-[#8e6e3f] underline underline-offset-2 hover:text-[#161311]"
                >
                  Use Auto ({detectedCurrency})
                </button>
              )}
            </div>
            <select
              id="account-currency-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as typeof currency)}
              className="mt-1.5 w-full border border-[#d6cec2] bg-[#fbf9f6] px-3 py-2.5 text-xs font-normal text-[#161311] focus:border-[#161311] focus:outline-none"
            >
              {currencies.map((code) => (
                <option key={code} value={code}>
                  {code} ({DISPLAY_CURRENCY_META[code].symbol.trim()}) —{" "}
                  {DISPLAY_CURRENCY_META[code].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 border border-[#e5ded3] bg-[#faf7f2] p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-light text-[#635a52]">Live Conversion</span>
              {loadingFx ? (
                <PriceSkeleton widthClass="w-24" />
              ) : (
                <span className="tabular-nums font-medium text-[#161311]">
                  $1.00 = {formatMoney(rates[currency], currency)}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="font-light text-[#635a52]">Example ($100.00 Piece)</span>
              {loadingFx || exampleFormatted === null ? (
                <PriceSkeleton widthClass="w-20" />
              ) : (
                <span className="tabular-nums font-medium text-[#a83823]">
                  {exampleFormatted}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="font-light text-[#635a52]">Feed Source</span>
              {loadingFx ? (
                <Skeleton className="h-4 w-16" />
              ) : (
                <span
                  className={`px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] ${
                    rateInfo.isLive
                      ? "bg-[#efeae1] text-[#2b241d]"
                      : "bg-[#f5ebdc] text-[#7c4f0b]"
                  }`}
                >
                  {rateInfo.isLive ? "Live API" : "Fallback"}
                </span>
              )}
            </div>
            <div className="pt-1 text-[10px] font-light text-[#635a52]">
              {loadingFx ? (
                <Skeleton className="h-3 w-52" />
              ) : (
                <>
                  {rateInfo.providerLabel}
                  {rateInfo.rateDate ? ` · Rate date ${rateInfo.rateDate}` : ""}
                  {lastCheckedLabel ? ` · Checked ${lastCheckedLabel}` : ""}
                </>
              )}
            </div>
          </div>

          <p className="text-[11px] font-light leading-relaxed text-[#635a52]">
            Rates refresh automatically every 60 seconds from our cached FX API (free keyless feeds publish daily reference updates). Checkout settlement remains anchored in USD until multi-currency live gateways are enabled.
          </p>
        </div>

        <div className="lg:col-span-7">
          <p className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#635a52]">
            Available Currencies (per $1.00 USD)
          </p>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {currencies.map((code) => {
              const active = currency === code;
              const meta = DISPLAY_CURRENCY_META[code];
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`border p-3.5 text-left transition ${
                    active
                      ? "border-[#161311] bg-[#161311] text-[#fbf9f6]"
                      : "border-[#e2dbd0] bg-[#fbf9f6] text-[#161311] hover:border-[#161311]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium tracking-[0.06em]">{code}</span>
                    <span className={`text-[10px] ${active ? "text-[#d6cec2]" : "text-[#635a52]"}`}>
                      {meta.symbol.trim()}
                    </span>
                  </div>
                  <p className={`mt-0.5 truncate text-[10px] font-light ${active ? "text-[#d6cec2]" : "text-[#635a52]"}`}>
                    {meta.label}
                  </p>
                  <div className="mt-2">
                    {loadingFx ? (
                      <Skeleton className={`h-3.5 w-14 ${active ? "opacity-40" : ""}`} />
                    ) : (
                      <p className="tabular-nums text-[11px] font-normal">
                        {Number(rates[code]).toFixed(code === "NGN" ? 2 : 4)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
