export const BRAND = {
  name: "TRAMÉA",
  asciiName: "tramea",
  tagline: "Composed silhouettes, intimates & virgin hair.",
  domain: "tramea.example",
  supportEmail: "concierge@tramea.example",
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
  NGN: { symbol: "₦", decimals: 2, defaultRateFromUsd: "1550.00", label: "Nigerian Naira" },
  GBP: { symbol: "£", decimals: 2, defaultRateFromUsd: "0.79", label: "British Pound" },
  EUR: { symbol: "€", decimals: 2, defaultRateFromUsd: "0.92", label: "Euro" },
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
  success: "#2F5D46",
  successBg: "#E5ECE7",
  warning: "#7C4F0B",
  warningBg: "#F5EBDC",
  error: "#8B1E24",
  errorBg: "#F3E3E4",
} as const;
