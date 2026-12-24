"use client";

import React from "react";
import { Globe, RefreshCw } from "lucide-react";
import { DISPLAY_CURRENCY_META, formatMoney } from "@tramea/shared";
import { useCurrency } from "./currency-provider";

export function AccountCurrencyPanel() {
  const { currency, setCurrency, currencies, rates, rateInfo, refreshing, refreshRates, format } =
    useCurrency();

  const lastCheckedLabel = rateInfo.fetchedAt
    ? new Date(rateInfo.fetchedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "Pending";

  return (
    <section className="border border-[#d6cec2] bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d6cec2] pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a83823]">
            <Globe className="h-3.5 w-3.5" /> Currency &amp; Live Exchange Rates
          </p>
          <h2 className="mt-1 font-serif text-2xl font-medium text-[#161311]">
            Display Currency Preferences
          </h2>
          <p className="mt-1 text-xs text-[#635a52]">
            Switch instantly between supported currencies — every price across the storefront, bag, and wishlist updates immediately.
          </p>
        </div>
        <button
          type="button"
          disabled={refreshing}
          onClick={() => void refreshRates(true)}
          className="inline-flex items-center gap-1.5 border border-[#161311] bg-white px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#161311] hover:bg-[#161311] hover:text-[#f7f4ef] disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? "Refreshing..." : "Refresh Rates"}
        </button>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div>
            <label
              htmlFor="account-currency-select"
              className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]"
            >
              Active Currency
            </label>
            <select
              id="account-currency-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as typeof currency)}
              className="mt-1.5 w-full border border-[#b5aa9a] bg-[#fbf9f6] px-3 py-2.5 font-mono text-xs font-medium text-[#161311] focus:border-[#161311] focus:outline-none"
            >
              {currencies.map((code) => (
                <option key={code} value={code}>
                  {code} ({DISPLAY_CURRENCY_META[code].symbol.trim()}) —{" "}
                  {DISPLAY_CURRENCY_META[code].label}
                </option>
              ))}
            </select>
          </div>

          <div className="border border-[#d6cec2] bg-[#f7f4ef] p-4 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[#635a52]">Live Conversion</span>
              <span className="font-mono font-semibold text-[#161311]">
                $1.00 = {formatMoney(rates[currency], currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#635a52]">Example ($100.00 Piece)</span>
              <span className="font-mono font-semibold text-[#a83823]">
                {format("100.00", "USD")}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#635a52]">Feed Source</span>
              <span
                className={`px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                  rateInfo.isLive
                    ? "bg-[#e5ece7] text-[#2f5d46]"
                    : "bg-[#f5ebdc] text-[#7c4f0b]"
                }`}
              >
                {rateInfo.isLive ? "Live API" : "Fallback"}
              </span>
            </div>
            <p className="pt-1 font-mono text-[10px] text-[#635a52]">
              {rateInfo.providerLabel}
              {rateInfo.rateDate ? ` · Rate date ${rateInfo.rateDate}` : ""} · Checked {lastCheckedLabel}
            </p>
          </div>

          <p className="text-[11px] leading-relaxed text-[#635a52]">
            Rates sync automatically every 60 seconds via our server-cached FX API (keyless free feeds publish daily reference updates; millisecond tick-by-tick streams require a paid institutional WebSocket feed). Checkout settlement stays anchored in USD until multi-currency live gateways are enabled.
          </p>
        </div>

        <div className="lg:col-span-7">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
            Available Currencies (per $1.00 USD)
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {currencies.map((code) => {
              const active = currency === code;
              const meta = DISPLAY_CURRENCY_META[code];
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`border p-3 text-left transition ${
                    active
                      ? "border-[#161311] bg-[#161311] text-[#f7f4ef]"
                      : "border-[#d6cec2] bg-[#fbf9f6] text-[#161311] hover:border-[#161311]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold">{code}</span>
                    <span className={`font-mono text-[10px] ${active ? "text-[#ded0bc]" : "text-[#635a52]"}`}>
                      {meta.symbol.trim()}
                    </span>
                  </div>
                  <p className={`mt-0.5 truncate text-[10px] ${active ? "text-[#d6cec2]" : "text-[#635a52]"}`}>
                    {meta.label}
                  </p>
                  <p className="mt-1.5 font-mono text-[11px] font-semibold tabular-nums">
                    {Number(rates[code]).toFixed(code === "NGN" ? 2 : 4)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
