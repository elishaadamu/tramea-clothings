"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DISPLAY_CURRENCIES,
  DISPLAY_CURRENCY_META,
  formatMoney,
  multiplyMoneyByFactor,
  type DisplayCurrency,
} from "@tramea/shared";

const STORAGE_KEY = "tramea_currency";

export interface FxRateInfo {
  source: string;
  providerLabel: string;
  rateDate: string;
  fetchedAt: string | null;
  isLive: boolean;
  nextPollSeconds: number;
}

interface CurrencyContextValue {
  currency: DisplayCurrency;
  setCurrency: (next: DisplayCurrency) => void;
  currencies: readonly DisplayCurrency[];
  rates: Record<DisplayCurrency, string>;
  rateInfo: FxRateInfo;
  refreshing: boolean;
  refreshRates: (manual?: boolean) => Promise<void>;
  convert: (amount: string | number, fromCurrency?: string) => string;
  format: (amount: string | number, fromCurrency?: string) => string;
  formatRange: (
    minAmount: string | number,
    maxAmount?: string | null,
    fromCurrency?: string
  ) => string;
}

function buildFallbackRates(): Record<DisplayCurrency, string> {
  const out = {} as Record<DisplayCurrency, string>;
  for (const code of DISPLAY_CURRENCIES) {
    out[code] = DISPLAY_CURRENCY_META[code].defaultRateFromUsd;
  }
  return out;
}

function isDisplayCurrency(val: string | null | undefined): val is DisplayCurrency {
  if (!val) return false;
  return (DISPLAY_CURRENCIES as readonly string[]).includes(val.toUpperCase());
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<DisplayCurrency>("USD");
  const [rates, setRates] = useState<Record<DisplayCurrency, string>>(buildFallbackRates);
  const [rateInfo, setRateInfo] = useState<FxRateInfo>({
    source: "INITIALIZING",
    providerLabel: "Loading live rates...",
    rateDate: "",
    fetchedAt: null,
    isLive: false,
    nextPollSeconds: 60,
  });
  const [refreshing, setRefreshing] = useState(false);

  // Restore saved user preference after hydration (avoids SSR mismatch)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isDisplayCurrency(saved)) {
        setCurrencyState(saved.toUpperCase() as DisplayCurrency);
        return;
      }
      const match = document.cookie.match(/(?:^|;\s*)tramea_currency=([A-Z]{3})/);
      if (match && isDisplayCurrency(match[1])) {
        setCurrencyState(match[1].toUpperCase() as DisplayCurrency);
      }
    } catch {
      // Storage unavailable — default cleanly to USD
    }
  }, []);

  const setCurrency = useCallback((next: DisplayCurrency) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.cookie = `tramea_currency=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refreshRates = useCallback(async (manual = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(manual ? "/api/fx-rates?refresh=1" : "/api/fx-rates", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        rates?: Partial<Record<DisplayCurrency, string>>;
        source?: string;
        providerLabel?: string;
        rateDate?: string;
        fetchedAt?: string;
        isLive?: boolean;
        nextPollSeconds?: number;
      };
      if (data.rates) {
        const merged = buildFallbackRates();
        for (const code of DISPLAY_CURRENCIES) {
          const val = data.rates[code];
          if (typeof val === "string" && /^\d+(\.\d+)?$/.test(val) && Number(val) > 0) {
            merged[code] = val;
          }
        }
        merged.USD = "1.00";
        setRates(merged);
      }
      setRateInfo({
        source: data.source ?? "UNKNOWN",
        providerLabel: data.providerLabel ?? "Live Exchange Rate Feed",
        rateDate: data.rateDate ?? "",
        fetchedAt: data.fetchedAt ?? new Date().toISOString(),
        isLive: Boolean(data.isLive),
        nextPollSeconds: data.nextPollSeconds ?? 60,
      });
    } catch {
      // Preserve last valid rates silently on transient network blip
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refreshRates(false);

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshRates(false);
      }
    }, 60 * 1000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshRates(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refreshRates]);

  const convert = useCallback(
    (amount: string | number, fromCurrency = "USD"): string => {
      const source = fromCurrency.toUpperCase();
      const raw = typeof amount === "number" ? amount.toFixed(2) : String(amount).trim();
      if (!/^-?\d+(\.\d+)?$/.test(raw)) return "0.00";
      if (source === currency) return raw;

      const targetRateStr = rates[currency] ?? "1.00";
      if (source === "USD") {
        return multiplyMoneyByFactor(raw, targetRateStr);
      }
      const sourceRateNum = Number(rates[source as DisplayCurrency] ?? "1.00");
      const targetRateNum = Number(targetRateStr);
      if (!Number.isFinite(sourceRateNum) || sourceRateNum <= 0 || !Number.isFinite(targetRateNum)) {
        return raw;
      }
      return multiplyMoneyByFactor(raw, (targetRateNum / sourceRateNum).toFixed(6));
    },
    [currency, rates]
  );

  const format = useCallback(
    (amount: string | number, fromCurrency = "USD"): string => {
      return formatMoney(convert(amount, fromCurrency), currency);
    },
    [convert, currency]
  );

  const formatRange = useCallback(
    (minAmount: string | number, maxAmount?: string | null, fromCurrency = "USD"): string => {
      const minStr = format(minAmount, fromCurrency);
      if (!maxAmount || Number(maxAmount) <= Number(minAmount)) return minStr;
      return `${minStr} – ${format(maxAmount, fromCurrency)}`;
    },
    [format]
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      setCurrency,
      currencies: DISPLAY_CURRENCIES,
      rates,
      rateInfo,
      refreshing,
      refreshRates,
      convert,
      format,
      formatRange,
    }),
    [currency, setCurrency, rates, rateInfo, refreshing, refreshRates, convert, format, formatRange]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used inside CurrencyProvider");
  return ctx;
}

export function Price({
  amount,
  from = "USD",
  className,
}: {
  amount: string | number;
  from?: string;
  className?: string;
}) {
  const { format } = useCurrency();
  return <span className={className}>{format(amount, from)}</span>;
}

export function CurrencySelector({
  dark = false,
  compact = false,
}: {
  dark?: boolean;
  compact?: boolean;
}) {
  const { currency, setCurrency, currencies } = useCurrency();
  return (
    <label className="inline-flex items-center">
      <span className="sr-only">Display currency</span>
      <select
        value={currency}
        onChange={(e) => setCurrency(e.target.value as DisplayCurrency)}
        aria-label="Select display currency"
        className={
          dark
            ? "cursor-pointer border border-[#2e2925] bg-[#211d1a] px-2.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#f7f4ef] focus:border-[#8e6e3f] focus:outline-none"
            : compact
            ? "cursor-pointer border border-[#d6cec2] bg-white px-2 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#161311] hover:border-[#161311] focus:border-[#a83823] focus:outline-none"
            : "cursor-pointer border border-[#b5aa9a] bg-white px-3 py-2 font-mono text-xs font-medium text-[#161311] focus:border-[#161311] focus:outline-none"
        }
      >
        {currencies.map((code) => (
          <option key={code} value={code}>
            {compact
              ? code
              : `${code} (${DISPLAY_CURRENCY_META[code].symbol.trim()}) — ${DISPLAY_CURRENCY_META[code].label}`}
          </option>
        ))}
      </select>
    </label>
  );
}
