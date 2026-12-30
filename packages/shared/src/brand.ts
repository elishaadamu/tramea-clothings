export const BRAND = {
  name: "TRAMÉA",
  asciiName: "tramea",
  legalName: "TRAMEA CLOTHINGS BUSINESSES",
  registrationNumber: "10096488",
  registrationAuthority: "Corporate Affairs Commission (CAC), Federal Republic of Nigeria",
  registrationAct: "Companies and Allied Matters Act 2020",
  businessNature: "Fashion Boutique",
  registeredAddress: "8, New Layout, Bassa, Plateau State, Nigeria",
  tagline: "Composed silhouettes, intimates & virgin hair.",
  domain: "trameaclothings.shop",
  supportEmail: "shop.trameaclothings@gmail.com",
  engineName: "Miterline",
  engineTagline: "Supply Orchestration Engine",
  defaultCurrency: "USD",
  supportedCurrencies: ["USD", "NGN", "GBP", "EUR"] as const,
} as const;

export type SupportedCurrency = (typeof BRAND.supportedCurrencies)[number];

export const CURRENCY_META: Record<
  SupportedCurrency,
  { symbol: string; decimals: number; defaultRateFromUsd: string; label: string }
> = {
  USD: { symbol: "$", decimals: 2, defaultRateFromUsd: "1.00", label: "US Dollar" },
  NGN: { symbol: "₦", decimals: 2, defaultRateFromUsd: "1396.46", label: "Nigerian Naira" },
  GBP: { symbol: "£", decimals: 2, defaultRateFromUsd: "0.78", label: "British Pound" },
  EUR: { symbol: "€", decimals: 2, defaultRateFromUsd: "0.94", label: "Euro" },
};

export const DISPLAY_CURRENCIES = [
  "USD",
  "NGN",
  "GBP",
  "EUR",
  "CAD",
  "AUD",
  "GHS",
  "ZAR",
  "AED",
] as const;

export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];

export const DISPLAY_CURRENCY_META: Record<
  DisplayCurrency,
  { symbol: string; decimals: number; defaultRateFromUsd: string; label: string }
> = {
  USD: { symbol: "$", decimals: 2, defaultRateFromUsd: "1.00", label: "US Dollar" },
  NGN: { symbol: "₦", decimals: 2, defaultRateFromUsd: "1396.46", label: "Nigerian Naira" },
  GBP: { symbol: "£", decimals: 2, defaultRateFromUsd: "0.7828", label: "British Pound" },
  EUR: { symbol: "€", decimals: 2, defaultRateFromUsd: "0.9350", label: "Euro" },
  CAD: { symbol: "CA$", decimals: 2, defaultRateFromUsd: "1.4364", label: "Canadian Dollar" },
  AUD: { symbol: "A$", decimals: 2, defaultRateFromUsd: "1.5345", label: "Australian Dollar" },
  GHS: { symbol: "GH₵", decimals: 2, defaultRateFromUsd: "12.0046", label: "Ghanaian Cedi" },
  ZAR: { symbol: "R", decimals: 2, defaultRateFromUsd: "17.7504", label: "South African Rand" },
  AED: { symbol: "AED ", decimals: 2, defaultRateFromUsd: "3.6725", label: "UAE Dirham" },
};

export const PALETTE = {
  bgPrimary: "#F7F4EF",
  bgSecondary: "#EDE8DF",
  bgTertiary: "#E3DCD0",
  bgElevated: "#FFFFFF",
  bgDark: "#161311",
  bgDarkElevated: "#211D1A",
  textPrimary: "#161311",
  textMuted: "#635A52",
  textInverse: "#F7F4EF",
  accentPrimary: "#A83823",
  accentPrimaryHover: "#8C2D1B",
  accentSecondary: "#8E6E3F",
  accentBrassText: "#6E542E",
  border: "#D6CEC2",
  borderStrong: "#B5AA9A",
  borderDark: "#2E2925",
  success: "#2B241D",
  successBg: "#EFEAE1",
  warning: "#7C4F0B",
  warningBg: "#F5EBDC",
  error: "#8B1E24",
  errorBg: "#F3E3E4",
} as const;
