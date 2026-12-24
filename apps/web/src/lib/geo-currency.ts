import type { DisplayCurrency } from "@tramea/shared";

/**
 * ISO 3166-1 alpha-2 country code -> supported display currency.
 * Any country not listed here (or unknown) falls back to USD.
 */
export const COUNTRY_TO_DISPLAY_CURRENCY: Readonly<Record<string, DisplayCurrency>> = {
  // United States & USD territories
  US: "USD",
  PR: "USD",
  VI: "USD",
  GU: "USD",
  AS: "USD",
  MP: "USD",
  // Nigeria
  NG: "NGN",
  // Ghana
  GH: "GHS",
  // South Africa
  ZA: "ZAR",
  // United Kingdom & Crown Dependencies
  GB: "GBP",
  GG: "GBP",
  JE: "GBP",
  IM: "GBP",
  // Canada
  CA: "CAD",
  // Australia & AUD territories
  AU: "AUD",
  NR: "AUD",
  TV: "AUD",
  KI: "AUD",
  // United Arab Emirates
  AE: "AED",
  // Eurozone & microstates using EUR
  AT: "EUR",
  BE: "EUR",
  CY: "EUR",
  DE: "EUR",
  EE: "EUR",
  ES: "EUR",
  FI: "EUR",
  FR: "EUR",
  GR: "EUR",
  HR: "EUR",
  IE: "EUR",
  IT: "EUR",
  LT: "EUR",
  LU: "EUR",
  LV: "EUR",
  MT: "EUR",
  NL: "EUR",
  PT: "EUR",
  SI: "EUR",
  SK: "EUR",
  AD: "EUR",
  MC: "EUR",
  ME: "EUR",
  SM: "EUR",
  VA: "EUR",
  XK: "EUR",
};

const GEO_HEADER_KEYS = [
  "x-vercel-ip-country",
  "cf-ipcountry",
  "cloudfront-viewer-country",
  "x-country-code",
] as const;

export function detectCountryFromHeaders(headers: Headers): string | null {
  for (const key of GEO_HEADER_KEYS) {
    const raw = headers.get(key)?.trim().toUpperCase();
    if (!raw || raw === "XX" || raw === "T1" || raw === "UNKNOWN") continue;
    if (/^[A-Z]{2}$/.test(raw)) {
      return raw;
    }
  }
  return null;
}

export function resolveCurrencyForCountry(
  countryCode: string | null | undefined
): DisplayCurrency {
  if (!countryCode) return "USD";
  const normalized = countryCode.trim().toUpperCase();
  return COUNTRY_TO_DISPLAY_CURRENCY[normalized] ?? "USD";
}
