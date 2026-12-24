import type { DisplayCurrency, SupportedCurrency } from "./brand";
import { DISPLAY_CURRENCY_META } from "./brand";

/**
 * Decimal-safe monetary arithmetic using integer minor units (cents/kobo).
 * Never uses IEEE-754 floating-point multiplication or addition on currency values.
 */

export type MoneyInput = string | number | bigint | { toString(): string };

const SCALE = 100n; // 2 decimal minor units

export function toMinorUnits(value: MoneyInput): bigint {
  if (typeof value === "bigint") {
    return value;
  }
  const raw = (typeof value === "number" ? value.toFixed(4) : value.toString()).trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid monetary value: "${raw}"`);
  }
  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart = "0", fracPart = ""] = unsigned.split(".");
  const padded = (fracPart + "000").slice(0, 3);
  const cents = BigInt(wholePart) * SCALE + BigInt(padded.slice(0, 2));
  const roundDigit = Number(padded[2] ?? "0");
  const rounded = roundDigit >= 5 ? cents + 1n : cents;
  return negative ? -rounded : rounded;
}

export function fromMinorUnits(minor: bigint): string {
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;
  const whole = abs / SCALE;
  const frac = (abs % SCALE).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

export function addMoney(...values: MoneyInput[]): string {
  let sum = 0n;
  for (const v of values) {
    sum += toMinorUnits(v);
  }
  return fromMinorUnits(sum);
}

export function subtractMoney(a: MoneyInput, b: MoneyInput): string {
  return fromMinorUnits(toMinorUnits(a) - toMinorUnits(b));
}

export function multiplyMoneyByInt(value: MoneyInput, qty: number): string {
  if (!Number.isInteger(qty) || qty < 0) {
    throw new Error(`Quantity must be a non-negative integer, received ${qty}`);
  }
  return fromMinorUnits(toMinorUnits(value) * BigInt(qty));
}

/**
 * Multiplies a monetary value by a decimal factor (e.g. percentage markup 1.65 or FX rate 1550.00)
 * using scaled BigInt arithmetic to avoid float drift.
 */
export function multiplyMoneyByFactor(value: MoneyInput, factor: string | number): string {
  const minor = toMinorUnits(value);
  const rawFactor = (typeof factor === "number" ? factor.toFixed(6) : factor).trim();
  if (!/^-?\d+(\.\d+)?$/.test(rawFactor)) {
    throw new Error(`Invalid factor: "${rawFactor}"`);
  }
  const negative = rawFactor.startsWith("-");
  const unsigned = negative ? rawFactor.slice(1) : rawFactor;
  const [w = "0", f = ""] = unsigned.split(".");
  const precision = Math.min(f.length, 6);
  const denom = 10n ** BigInt(precision);
  const numer = BigInt(w + f.slice(0, precision));
  const rawResult = minor * numer;
  // half-up rounding
  const absRes = rawResult < 0n ? -rawResult : rawResult;
  const rounded = (absRes + denom / 2n) / denom;
  const signed = (rawResult < 0n) !== negative ? -rounded : rounded;
  return fromMinorUnits(signed);
}

export function percentageOfMoney(value: MoneyInput, percent: string | number): string {
  const p = typeof percent === "number" ? percent.toString() : percent.trim();
  if (!/^-?\d+(\.\d+)?$/.test(p)) {
    throw new Error(`Invalid percentage: "${p}"`);
  }
  const factor = Number(p) / 100;
  // Convert percentage cleanly via string shift without float drift
  const negative = p.startsWith("-");
  const unsigned = negative ? p.slice(1) : p;
  const [w = "0", f = ""] = unsigned.split(".");
  const digits = w + f;
  const decimalPos = w.length - 2;
  let shifted: string;
  if (decimalPos <= 0) {
    shifted = "0." + "0".repeat(-decimalPos) + digits;
  } else {
    shifted = digits.slice(0, decimalPos) + "." + digits.slice(decimalPos);
  }
  void factor;
  return multiplyMoneyByFactor(value, negative ? `-${shifted}` : shifted);
}

export function compareMoney(a: MoneyInput, b: MoneyInput): -1 | 0 | 1 {
  const ma = toMinorUnits(a);
  const mb = toMinorUnits(b);
  if (ma < mb) return -1;
  if (ma > mb) return 1;
  return 0;
}

export function maxMoney(a: MoneyInput, b: MoneyInput): string {
  return compareMoney(a, b) >= 0 ? fromMinorUnits(toMinorUnits(a)) : fromMinorUnits(toMinorUnits(b));
}

export type RoundingRule = "NONE" | "END_99" | "END_95" | "WHOLE" | "NEAREST_5";

export function applyPriceRounding(value: MoneyInput, rule: RoundingRule): string {
  const minor = toMinorUnits(value);
  if (minor <= 0n) return "0.00";
  const whole = minor / SCALE;
  const cents = minor % SCALE;

  switch (rule) {
    case "NONE":
      return fromMinorUnits(minor);
    case "WHOLE":
      return fromMinorUnits((cents >= 50n ? whole + 1n : whole) * SCALE);
    case "END_99": {
      const targetWhole = whole === 0n ? 0n : cents === 0n ? whole - 1n : whole;
      return fromMinorUnits(targetWhole * SCALE + 99n);
    }
    case "END_95": {
      const targetWhole = cents > 95n ? whole + 1n : whole;
      return fromMinorUnits(targetWhole * SCALE + 95n);
    }
    case "NEAREST_5": {
      const rem = whole % 5n;
      const base = whole - rem;
      const roundedWhole = rem >= 3n || (rem === 2n && cents >= 50n) ? base + 5n : base;
      const safe = roundedWhole === 0n ? 5n : roundedWhole;
      return fromMinorUnits(safe * SCALE);
    }
  }
}

export function formatMoney(
  value: MoneyInput,
  currency: DisplayCurrency | SupportedCurrency | string = "USD"
): string {
  const minor = toMinorUnits(value);
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;
  const whole = abs / SCALE;
  const frac = (abs % SCALE).toString().padStart(2, "0");
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const meta = DISPLAY_CURRENCY_META[currency as DisplayCurrency];
  const symbol = meta?.symbol ?? `${currency} `;
  return `${negative ? "-" : ""}${symbol}${wholeFormatted}.${frac}`;
}
