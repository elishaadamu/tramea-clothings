import { NextResponse } from "next/server";
import {
  DISPLAY_CURRENCIES,
  DISPLAY_CURRENCY_META,
  type DisplayCurrency,
} from "@tramea/shared";
import {
  detectCountryFromHeaders,
  resolveCurrencyForCountry,
} from "@/lib/geo-currency";

export const dynamic = "force-dynamic";

interface CachedFxPayload {
  base: "USD";
  rates: Record<DisplayCurrency, string>;
  source: "EXCHANGERATE_API_KEYED" | "CURRENCY_API_FRANKFURTER" | "CURRENCY_API" | "FRANKFURTER" | "STATIC_FALLBACK";
  providerLabel: string;
  rateDate: string;
  fetchedAt: string;
  fetchedAtMs: number;
  isLive: boolean;
  nextPollSeconds: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute server cache for free REST feeds
const MANUAL_REFRESH_COOLDOWN_MS = 10 * 1000; // Prevent upstream abuse on rapid clicks

let cachedFx: CachedFxPayload | null = null;

function buildDefaultRates(): Record<DisplayCurrency, string> {
  const rates = {} as Record<DisplayCurrency, string>;
  for (const code of DISPLAY_CURRENCIES) {
    rates[code] = DISPLAY_CURRENCY_META[code].defaultRateFromUsd;
  }
  return rates;
}

function normalizeRate(raw: unknown): string | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n >= 10 ? n.toFixed(4) : n.toFixed(6);
}

async function fetchLiveRates(): Promise<CachedFxPayload> {
  const now = new Date();
  const rates = buildDefaultRates();
  rates.USD = "1.00";

  // 1. Optional paid/keyed real-time provider (e.g. 60s updates on paid ExchangeRate-API tiers)
  const apiKey = process.env.EXCHANGE_RATE_API_KEY?.trim();
  if (apiKey) {
    try {
      const res = await fetch(
        `https://v6.exchangerate-api.com/v6/${encodeURIComponent(apiKey)}/latest/USD`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          result?: string;
          conversion_rates?: Record<string, number>;
          time_last_update_utc?: string;
        };
        if (json.result === "success" && json.conversion_rates) {
          for (const code of DISPLAY_CURRENCIES) {
            if (code === "USD") continue;
            const norm = normalizeRate(json.conversion_rates[code]);
            if (norm) rates[code] = norm;
          }
          return {
            base: "USD",
            rates,
            source: "EXCHANGERATE_API_KEYED",
            providerLabel: "ExchangeRate-API (Live Keyed Feed)",
            rateDate: json.time_last_update_utc ?? now.toISOString(),
            fetchedAt: now.toISOString(),
            fetchedAtMs: now.getTime(),
            isLive: true,
            nextPollSeconds: 60,
          };
        }
      }
    } catch {
      // Fall through cleanly to keyless public feeds
    }
  }

  // 2. Keyless public feeds in parallel:
  //    - Currency-API CDN covers ALL 9 currencies including NGN, GHS, AED, ZAR
  //    - Frankfurter overlays fresher ECB central-bank reference rates for majors
  const [cdnRes, frankRes] = await Promise.allSettled([
    fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json", {
      signal: AbortSignal.timeout(6000),
    }),
    fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,GBP,CAD,AUD,ZAR", {
      signal: AbortSignal.timeout(6000),
    }),
  ]);

  let gotCdn = false;
  let gotFrank = false;
  let rateDate = now.toISOString().slice(0, 10);

  if (cdnRes.status === "fulfilled" && cdnRes.value.ok) {
    try {
      const cdn = (await cdnRes.value.json()) as {
        date?: string;
        usd?: Record<string, number>;
      };
      if (cdn.usd) {
        gotCdn = true;
        if (cdn.date) rateDate = cdn.date;
        for (const code of DISPLAY_CURRENCIES) {
          if (code === "USD") continue;
          const norm = normalizeRate(cdn.usd[code.toLowerCase()]);
          if (norm) rates[code] = norm;
        }
      }
    } catch {
      gotCdn = false;
    }
  }

  if (frankRes.status === "fulfilled" && frankRes.value.ok) {
    try {
      const frank = (await frankRes.value.json()) as {
        date?: string;
        rates?: Record<string, number>;
      };
      if (frank.rates) {
        gotFrank = true;
        if (frank.date) rateDate = frank.date;
        for (const code of ["EUR", "GBP", "CAD", "AUD", "ZAR"] as const) {
          const norm = normalizeRate(frank.rates[code]);
          if (norm) rates[code] = norm;
        }
      }
    } catch {
      gotFrank = false;
    }
  }

  if (gotCdn && gotFrank) {
    return {
      base: "USD",
      rates,
      source: "CURRENCY_API_FRANKFURTER",
      providerLabel: "Currency-API + Frankfurter (ECB Reference)",
      rateDate,
      fetchedAt: now.toISOString(),
      fetchedAtMs: now.getTime(),
      isLive: true,
      nextPollSeconds: 60,
    };
  }
  if (gotCdn) {
    return {
      base: "USD",
      rates,
      source: "CURRENCY_API",
      providerLabel: "Currency-API CDN (Daily Reference)",
      rateDate,
      fetchedAt: now.toISOString(),
      fetchedAtMs: now.getTime(),
      isLive: true,
      nextPollSeconds: 60,
    };
  }
  if (gotFrank) {
    return {
      base: "USD",
      rates,
      source: "FRANKFURTER",
      providerLabel: "Frankfurter ECB (Majors Live; NGN/GHS/AED Reference)",
      rateDate,
      fetchedAt: now.toISOString(),
      fetchedAtMs: now.getTime(),
      isLive: true,
      nextPollSeconds: 60,
    };
  }

  return {
    base: "USD",
    rates,
    source: "STATIC_FALLBACK",
    providerLabel: "Reference Fallback (Upstream Unavailable)",
    rateDate,
    fetchedAt: now.toISOString(),
    fetchedAtMs: now.getTime(),
    isLive: false,
    nextPollSeconds: 60,
  };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";
  const nowMs = Date.now();

  const shouldBypass =
    forceRefresh && (!cachedFx || nowMs - cachedFx.fetchedAtMs >= MANUAL_REFRESH_COOLDOWN_MS);
  const cacheFresh = cachedFx && nowMs - cachedFx.fetchedAtMs < CACHE_TTL_MS;

  if (!cacheFresh || shouldBypass) {
    cachedFx = await fetchLiveRates();
  }

  const payload = cachedFx!;
  const detectedCountry = detectCountryFromHeaders(req.headers);
  const detectedCurrency = resolveCurrencyForCountry(detectedCountry);

  return NextResponse.json(
    {
      base: payload.base,
      rates: payload.rates,
      source: payload.source,
      providerLabel: payload.providerLabel,
      rateDate: payload.rateDate,
      fetchedAt: payload.fetchedAt,
      isLive: payload.isLive,
      nextPollSeconds: payload.nextPollSeconds,
      detectedCountry,
      detectedCurrency,
    },
    {
      headers: {
        // Never cache per-visitor geo headers at the CDN edge; FX upstream stays cached in memory
        "Cache-Control": "private, no-store",
      },
    }
  );
}
