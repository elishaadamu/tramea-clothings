import { percentageOfMoney } from "./money";

export interface CountryTaxRule {
  code: string;
  name: string;
  statutoryVatPercent: string;
  /**
   * Only charge tax at checkout where the store collects tax directly (default: Nigeria 7.5% VAT).
   * Charging foreign VAT before holding UK VAT / EU IOSS / US nexus registrations causes checkout
   * abandonment and compliance errors. Flip `collectAtCheckout` to true once registered in a region.
   */
  collectAtCheckout: boolean;
  label: string;
  checkoutNote: string;
}

export const SUPPORTED_COUNTRIES: readonly CountryTaxRule[] = [
  {
    code: "NG",
    name: "Nigeria",
    statutoryVatPercent: "7.50",
    collectAtCheckout: true,
    label: "VAT (7.5%)",
    checkoutNote: "Nigeria statutory 7.5% VAT applied at checkout.",
  },
  {
    code: "US",
    name: "United States",
    statutoryVatPercent: "0.00",
    collectAtCheckout: false,
    label: "Sales Tax / Duties",
    checkoutNote: "No federal VAT added at checkout. State sales tax or import duties may apply at delivery.",
  },
  {
    code: "GB",
    name: "United Kingdom",
    statutoryVatPercent: "20.00",
    collectAtCheckout: false,
    label: "Import VAT / Duties",
    checkoutNote: "UK VAT (20% statutory) is not charged here; local import VAT/duties may apply on delivery.",
  },
  {
    code: "FR",
    name: "France",
    statutoryVatPercent: "20.00",
    collectAtCheckout: false,
    label: "EU VAT / Duties",
    checkoutNote: "EU import VAT/duties are not charged at checkout; carrier clearance fees may apply on delivery.",
  },
  {
    code: "DE",
    name: "Germany",
    statutoryVatPercent: "19.00",
    collectAtCheckout: false,
    label: "EU VAT / Duties",
    checkoutNote: "EU import VAT/duties are not charged at checkout; carrier clearance fees may apply on delivery.",
  },
  {
    code: "IE",
    name: "Ireland",
    statutoryVatPercent: "23.00",
    collectAtCheckout: false,
    label: "EU VAT / Duties",
    checkoutNote: "EU import VAT/duties are not charged at checkout; carrier clearance fees may apply on delivery.",
  },
  {
    code: "NL",
    name: "Netherlands",
    statutoryVatPercent: "21.00",
    collectAtCheckout: false,
    label: "EU VAT / Duties",
    checkoutNote: "EU import VAT/duties are not charged at checkout; carrier clearance fees may apply on delivery.",
  },
  {
    code: "IT",
    name: "Italy",
    statutoryVatPercent: "22.00",
    collectAtCheckout: false,
    label: "EU VAT / Duties",
    checkoutNote: "EU import VAT/duties are not charged at checkout; carrier clearance fees may apply on delivery.",
  },
  {
    code: "ES",
    name: "Spain",
    statutoryVatPercent: "21.00",
    collectAtCheckout: false,
    label: "EU VAT / Duties",
    checkoutNote: "EU import VAT/duties are not charged at checkout; carrier clearance fees may apply on delivery.",
  },
  {
    code: "CA",
    name: "Canada",
    statutoryVatPercent: "5.00",
    collectAtCheckout: false,
    label: "GST / Import Duties",
    checkoutNote: "No extra tax added at checkout. Local GST/PST or import duties may apply on delivery.",
  },
  {
    code: "GH",
    name: "Ghana",
    statutoryVatPercent: "15.00",
    collectAtCheckout: false,
    label: "Import VAT / Duties",
    checkoutNote: "No extra tax added at checkout. Local import VAT or customs duties may apply on delivery.",
  },
  {
    code: "ZA",
    name: "South Africa",
    statutoryVatPercent: "15.00",
    collectAtCheckout: false,
    label: "Import VAT / Duties",
    checkoutNote: "No extra tax added at checkout. Local import VAT or customs duties may apply on delivery.",
  },
  {
    code: "AE",
    name: "United Arab Emirates",
    statutoryVatPercent: "5.00",
    collectAtCheckout: false,
    label: "VAT / Import Duties",
    checkoutNote: "No extra tax added at checkout. Local import VAT/duties may apply on delivery.",
  },
  {
    code: "AU",
    name: "Australia",
    statutoryVatPercent: "10.00",
    collectAtCheckout: false,
    label: "GST / Import Duties",
    checkoutNote: "No extra tax added at checkout. Local GST or import duties may apply on delivery.",
  },
] as const;

export function resolveCountryTaxRule(countryInput: string | null | undefined): CountryTaxRule {
  const raw = (countryInput ?? "").trim().toLowerCase();
  const match = SUPPORTED_COUNTRIES.find(
    (c) => c.name.toLowerCase() === raw || c.code.toLowerCase() === raw
  );
  if (match) return match;
  return {
    code: "INTL",
    name: countryInput?.trim() || "International",
    statutoryVatPercent: "0.00",
    collectAtCheckout: false,
    label: "Import Taxes / Duties",
    checkoutNote: "No extra tax added at checkout. Local import VAT or customs duties may apply at delivery.",
  };
}

export function calculateOrderTax(
  countryInput: string | null | undefined,
  taxableSubtotal: string,
  storeDefaultRateOverride?: string | null
): {
  taxAmount: string;
  taxRatePercent: string;
  label: string;
  note: string;
  collectedAtCheckout: boolean;
} {
  const rule = resolveCountryTaxRule(countryInput);
  if (!rule.collectAtCheckout) {
    return {
      taxAmount: "0.00",
      taxRatePercent: "0.00",
      label: rule.label,
      note: rule.checkoutNote,
      collectedAtCheckout: false,
    };
  }
  const effectiveRate =
    rule.code === "NG" && storeDefaultRateOverride && /^\d+(\.\d{1,2})?$/.test(storeDefaultRateOverride.trim())
      ? storeDefaultRateOverride.trim()
      : rule.statutoryVatPercent;
  const amount = Number(taxableSubtotal) > 0 ? percentageOfMoney(taxableSubtotal, effectiveRate) : "0.00";
  return {
    taxAmount: amount,
    taxRatePercent: effectiveRate,
    label: `${rule.name} VAT (${Number(effectiveRate).toFixed(1).replace(/\.0$/, "")}%)`,
    note: rule.checkoutNote,
    collectedAtCheckout: true,
  };
}
