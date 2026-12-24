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
import { PriceSkeleton } from "./skeleton";

const STORAGE_KEY = "tramea_currency";
const MANUAL_OVERRIDE_KEY = "tramea_currency_manual";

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
  resetToAutoCurrency: () => void;
  detectedCountry: string | null;
  detectedCurrency: DisplayCurrency;
  isAutoDetected: boolean;
  currencies: readonly DisplayCurrency[];
  rates: Record<DisplayCurrency, string> | null;
  ratesLoaded: boolean;
  isConverting: boolean;
  rateInfo: FxRateInfo;
  refreshing: boolean;
  refreshRates: (manual?: boolean) => Promise<void>;
  convert: (amount: string | number, fromCurrency?: string) => string | null;
  format: (amount: string | number, fromCurrency?: string) => string | null;
  formatRange: (
    minAmount: string | number,
    maxAmount?: string | null,
    fromCurrency?: string
  ) => string | null;
}

function buildReferenceRates(): Record<DisplayCurrency, string> {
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

function hasManualOverride(): boolean {
  try {
    return window.localStorage.getItem(MANUAL_OVERRIDE_KEY) === "1";
  } catch {
    return false;
  }
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<DisplayCurrency>("USD");
  const [detectedCountry, setDetectedCountry] = useState<string | null>(null);
  const [detectedCurrency, setDetectedCurrency] = useState<DisplayCurrency>("USD");
  const [isAutoDetected, setIsAutoDetected] = useState(true);
  const [rates, setRates] = useState<Record<DisplayCurrency, string> | null>(null);
  const [ratesLoaded, setRatesLoaded] = useState(false);
  const [rateInfo, setRateInfo] = useState<FxRateInfo>({
    source: "INITIALIZING",
    providerLabel: "Syncing live rates...",
    rateDate: "",
    fetchedAt: null,
    isLive: false,
    nextPollSeconds: 60,
  });
  const [refreshing, setRefreshing] = useState(true);

  useEffect(() => {
    try {
      if (!hasManualOverride()) return;
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isDisplayCurrency(saved)) {
        setCurrencyState(saved.toUpperCase() as DisplayCurrency);
        setIsAutoDetected(false);
        return;
      }
      const match = document.cookie.match(/(?:^|;\s*)tramea_currency=([A-Z]{3})/);
      if (match && isDisplayCurrency(match[1])) {
        setCurrencyState(match[1].toUpperCase() as DisplayCurrency);
        setIsAutoDetected(false);
      }
    } catch {
      // Storage unavailable — auto-detection will run via /api/fx-rates
    }
  }, []);

  const setCurrency = useCallback((next: DisplayCurrency) => {
    setCurrencyState(next);
    setIsAutoDetected(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.localStorage.setItem(MANUAL_OVERRIDE_KEY, "1");
      document.cookie = `tramea_currency=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore storage errors
    }
  }, []);

  const resetToAutoCurrency = useCallback(() => {
    setIsAutoDetected(true);
    setCurrencyState(detectedCurrency);
    try {
      window.localStorage.removeItem(MANUAL_OVERRIDE_KEY);
      window.localStorage.removeItem(STORAGE_KEY);
      document.cookie = "tramea_currency=; path=/; max-age=0; SameSite=Lax";
    } catch {
      // Ignore storage errors
    }
  }, [detectedCurrency]);

  const refreshRates = useCallback(async (manual = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(manual ? "/api/fx-rates?refresh=1" : "/api/fx-rates", {
        cache: "no-store",
      });
      if (!res.ok) {
        if (!ratesLoaded) {
          setRates(buildReferenceRates());
          setRatesLoaded(true);
        }
        return;
      }
      const data = (await res.json()) as {
        rates?: Partial<Record<DisplayCurrency, string>>;
        source?: string;
        providerLabel?: string;
        rateDate?: string;
        fetchedAt?: string;
        isLive?: boolean;
        nextPollSeconds?: number;
        detectedCountry?: string | null;
        detectedCurrency?: string;
      };
      const geoCurrency: DisplayCurrency = isDisplayCurrency(data.detectedCurrency)
        ? (data.detectedCurrency.toUpperCase() as DisplayCurrency)
        : "USD";
      setDetectedCountry(data.detectedCountry ?? null);
      setDetectedCurrency(geoCurrency);
      if (!hasManualOverride()) {
        setCurrencyState(geoCurrency);
        setIsAutoDetected(true);
      }
      if (data.rates) {
        const merged = buildReferenceRates();
        for (const code of DISPLAY_CURRENCIES) {
          const val = data.rates[code];
          if (typeof val === "string" && /^\d+(\.\d+)?$/.test(val) && Number(val) > 0) {
            merged[code] = val;
          }
        }
        merged.USD = "1.00";
        setRates(merged);
        setRatesLoaded(true);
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
      // Never overwrite valid rates; only settle initial state if nothing loaded yet
      setRates((prev) => prev ?? buildReferenceRates());
      setRatesLoaded(true);
    } finally {
      setRefreshing(false);
    }
  }, [ratesLoaded]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only show skeleton loaders when a currency conversion actually needs live FX rates
  const isConverting = currency !== "USD" && (!ratesLoaded || !rates);

  const convert = useCallback(
    (amount: string | number, fromCurrency = "USD"): string | null => {
      const source = fromCurrency.toUpperCase();
      const raw = typeof amount === "number" ? amount.toFixed(2) : String(amount).trim();
      if (!/^-?\d+(\.\d+)?$/.test(raw)) return "0.00";
      if (source === currency) return raw;
      if (!ratesLoaded || !rates) return null;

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
    [currency, rates, ratesLoaded]
  );

  const format = useCallback(
    (amount: string | number, fromCurrency = "USD"): string | null => {
      const converted = convert(amount, fromCurrency);
      if (converted === null) return null;
      return formatMoney(converted, currency);
    },
    [convert, currency]
  );

  const formatRange = useCallback(
    (minAmount: string | number, maxAmount?: string | null, fromCurrency = "USD"): string | null => {
      const minStr = format(minAmount, fromCurrency);
      if (minStr === null) return null;
      if (!maxAmount || Number(maxAmount) <= Number(minAmount)) return minStr;
      const maxStr = format(maxAmount, fromCurrency);
      if (maxStr === null) return null;
      return `${minStr} – ${maxStr}`;
    },
    [format]
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      setCurrency,
      resetToAutoCurrency,
      detectedCountry,
      detectedCurrency,
      isAutoDetected,
      currencies: DISPLAY_CURRENCIES,
      rates,
      ratesLoaded,
      isConverting,
      rateInfo,
      refreshing,
      refreshRates,
      convert,
      format,
      formatRange,
    }),
    [
      currency,
      setCurrency,
      resetToAutoCurrency,
      detectedCountry,
      detectedCurrency,
      isAutoDetected,
      rates,
      ratesLoaded,
      isConverting,
      rateInfo,
      refreshing,
      refreshRates,
      convert,
      format,
      formatRange,
    ]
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
  skeletonWidth = "w-14",
}: {
  amount: string | number;
  from?: string;
  className?: string;
  skeletonWidth?: string;
}) {
  const { format, refreshing, currency } = useCurrency();
  const formatted = format(amount, from);
  if (formatted === null || (currency !== from.toUpperCase() && refreshing)) {
    return <PriceSkeleton widthClass={skeletonWidth} />;
  }
  return <span className={className}>{formatted}</span>;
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
            ? "cursor-pointer border border-[#2e2925] bg-[#211d1a] px-2.5 py-1.5 text-[11px] font-normal uppercase tracking-[0.12em] text-[#f7f4ef] focus:border-[#8e6e3f] focus:outline-none"
            : compact
            ? "cursor-pointer border border-[#ded7cd] bg-white px-2 py-1 text-[11px] font-normal uppercase tracking-[0.1em] text-[#161311] hover:border-[#161311] focus:border-[#a83823] focus:outline-none"
            : "cursor-pointer border border-[#b5aa9a] bg-white px-3 py-2 text-xs font-normal text-[#161311] focus:border-[#161311] focus:outline-none"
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
