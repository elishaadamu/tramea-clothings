import {
  addMoney,
  applyPriceRounding,
  compareMoney,
  fromMinorUnits,
  multiplyMoneyByFactor,
  percentageOfMoney,
  subtractMoney,
  toMinorUnits,
  type RoundingRule,
} from "@tramea/shared";
import type { PricingBreakdown, PricingRuleInput } from "./types";

export interface ProfitTier {
  upTo: string | null;
  mode: "FIXED_BASE_PROFIT" | "PERCENTAGE_BAND";
  value: string;
  label: string;
}

/**
 * Progressive, strictly monotonic tiered profit schedule.
 * Guarantees >= $10.00 net profit (after payment fees) on small items under $15 landed,
 * then adds declining percentage markups per incremental band so higher-ticket pieces
 * (e.g. virgin hair wigs) stay competitively priced with zero cliff jumps.
 */
export const DEFAULT_PROFIT_TIERS: readonly ProfitTier[] = [
  {
    upTo: "15.00",
    mode: "FIXED_BASE_PROFIT",
    value: "10.00",
    label: "Under $15 landed → +$10.00 net profit",
  },
  {
    upTo: "40.00",
    mode: "PERCENTAGE_BAND",
    value: "100.00",
    label: "$15 – $40 band → +100% markup on band",
  },
  {
    upTo: "100.00",
    mode: "PERCENTAGE_BAND",
    value: "70.00",
    label: "$40 – $100 band → +70% markup on band",
  },
  {
    upTo: "200.00",
    mode: "PERCENTAGE_BAND",
    value: "50.00",
    label: "$100 – $200 band → +50% markup on band",
  },
  {
    upTo: null,
    mode: "PERCENTAGE_BAND",
    value: "35.00",
    label: "Above $200 band → +35% markup on band",
  },
] as const;

export function calculateTieredTargetProfit(landedCost: string): {
  targetProfit: string;
  tierLabel: string;
} {
  const landedMinor = toMinorUnits(landedCost);
  if (landedMinor <= 0n) {
    return { targetProfit: "0.00", tierLabel: "No supplier cost provided" };
  }

  let prevUpperMinor = 0n;
  let totalProfitMinor = 0n;
  let activeLabel: string = DEFAULT_PROFIT_TIERS[0]!.label;

  for (const tier of DEFAULT_PROFIT_TIERS) {
    const upperMinor = tier.upTo ? toMinorUnits(tier.upTo) : null;
    if (tier.mode === "FIXED_BASE_PROFIT") {
      totalProfitMinor += toMinorUnits(tier.value);
      activeLabel = tier.label;
      if (upperMinor !== null && landedMinor <= upperMinor) {
        return { targetProfit: fromMinorUnits(totalProfitMinor), tierLabel: activeLabel };
      }
      prevUpperMinor = upperMinor ?? prevUpperMinor;
      continue;
    }

    if (landedMinor <= prevUpperMinor) break;
    const bandTop = upperMinor === null ? landedMinor : landedMinor < upperMinor ? landedMinor : upperMinor;
    const bandAmountMinor = bandTop - prevUpperMinor;
    if (bandAmountMinor > 0n) {
      const bandProfit = percentageOfMoney(fromMinorUnits(bandAmountMinor), tier.value);
      totalProfitMinor += toMinorUnits(bandProfit);
      activeLabel = tier.label;
    }
    if (upperMinor === null || landedMinor <= upperMinor) {
      return { targetProfit: fromMinorUnits(totalProfitMinor), tierLabel: activeLabel };
    }
    prevUpperMinor = upperMinor;
  }

  return { targetProfit: fromMinorUnits(totalProfitMinor), tierLabel: activeLabel };
}

export interface TieredPricingBreakdown extends PricingBreakdown {
  targetNetProfit: string;
  tierLabel: string;
}

/**
 * Computes automatic tiered retail selling price using supplier cost + shipping,
 * solves for payment fees so net profit strictly clears the bracket profit target,
 * and applies psychological rounding without ever dropping below target profit.
 */
export function calculateTieredSellingPrice(
  supplierCost: string,
  shippingCost: string,
  opts?: {
    includeShipping?: boolean;
    currencyConversionRate?: string;
    paymentFeePercent?: string;
    paymentFeeFixed?: string;
    roundingRule?: RoundingRule;
  },
  manualOverridePrice?: string | null
): TieredPricingBreakdown {
  const includeShipping = opts?.includeShipping ?? true;
  const fxRate = opts?.currencyConversionRate ?? "1.00";
  const feePct = opts?.paymentFeePercent ?? "2.90";
  const feeFixed = opts?.paymentFeeFixed ?? "0.30";
  const roundingRule = opts?.roundingRule ?? "END_99";

  const baseUsd = includeShipping ? addMoney(supplierCost, shippingCost) : addMoney(supplierCost);
  const landedConverted = multiplyMoneyByFactor(baseUsd, fxRate);
  const landedMinor = toMinorUnits(landedConverted);

  if (!manualOverridePrice && landedMinor <= 0n) {
    return {
      supplierCostUsd: addMoney(supplierCost),
      shippingCostUsd: addMoney(shippingCost),
      landedCostConverted: landedConverted,
      rawTargetPrice: "0.00",
      roundedSellingPrice: "0.00",
      estimatedPaymentFee: "0.00",
      estimatedGrossProfit: "0.00",
      marginPercent: "0.0",
      minProfitApplied: false,
      targetNetProfit: "0.00",
      tierLabel: "No supplier cost provided",
    };
  }

  const { targetProfit, tierLabel } = calculateTieredTargetProfit(landedConverted);
  const divisor = Math.max(0.05, 1 - Number(feePct) / 100);
  const neededBeforeFee = addMoney(landedConverted, targetProfit, feeFixed);
  const targetPrice = manualOverridePrice
    ? addMoney(manualOverridePrice)
    : multiplyMoneyByFactor(neededBeforeFee, (1 / divisor).toFixed(6));

  let rounded = manualOverridePrice
    ? addMoney(manualOverridePrice)
    : applyPriceRounding(targetPrice, roundingRule);

  let estimatedPaymentFee = addMoney(percentageOfMoney(rounded, feePct), feeFixed);
  let estimatedGrossProfit = subtractMoney(subtractMoney(rounded, landedConverted), estimatedPaymentFee);

  // Guard against rounding rules (e.g. .00 → .99 drop) dipping 1–50 cents below the guaranteed target profit
  let minProfitApplied = false;
  if (!manualOverridePrice && compareMoney(estimatedGrossProfit, targetProfit) < 0) {
    rounded = addMoney(rounded, "1.00");
    estimatedPaymentFee = addMoney(percentageOfMoney(rounded, feePct), feeFixed);
    estimatedGrossProfit = subtractMoney(subtractMoney(rounded, landedConverted), estimatedPaymentFee);
    minProfitApplied = true;
  } else if (!manualOverridePrice && compareMoney(landedConverted, "15.00") <= 0) {
    minProfitApplied = true;
  }

  const roundedMinor = toMinorUnits(rounded);
  const profitMinor = toMinorUnits(estimatedGrossProfit);
  const marginPercent =
    roundedMinor > 0n ? ((Number(profitMinor) / Number(roundedMinor)) * 100).toFixed(1) : "0.0";

  return {
    supplierCostUsd: addMoney(supplierCost),
    shippingCostUsd: addMoney(shippingCost),
    landedCostConverted: landedConverted,
    rawTargetPrice: targetPrice,
    roundedSellingPrice: rounded,
    estimatedPaymentFee,
    estimatedGrossProfit,
    marginPercent,
    minProfitApplied,
    targetNetProfit: targetProfit,
    tierLabel,
  };
}

/**
 * Deterministic, decimal-safe pricing engine for Miterline.
 * Computes landed cost, FX conversion, markup, minimum profit floor,
 * estimated payment fee, psychological rounding, and resulting gross profit.
 */
export function calculateSellingPrice(
  supplierCost: string,
  shippingCost: string,
  rule: PricingRuleInput,
  manualOverridePrice?: string | null
): PricingBreakdown {
  const baseUsd = rule.includeShipping ? addMoney(supplierCost, shippingCost) : addMoney(supplierCost);
  const landedConverted = multiplyMoneyByFactor(baseUsd, rule.currencyConversionRate);

  let targetPrice: string;
  if (manualOverridePrice) {
    targetPrice = addMoney(manualOverridePrice);
  } else if (rule.markupType === "FIXED") {
    targetPrice = addMoney(landedConverted, rule.markupValue);
  } else {
    const markupAmt = percentageOfMoney(landedConverted, rule.markupValue);
    targetPrice = addMoney(landedConverted, markupAmt);
  }

  let minProfitApplied = false;
  if (!manualOverridePrice) {
    const feeOnTarget = addMoney(
      percentageOfMoney(targetPrice, rule.paymentFeePercent),
      rule.paymentFeeFixed
    );
    const projectedProfit = subtractMoney(subtractMoney(targetPrice, landedConverted), feeOnTarget);
    if (compareMoney(projectedProfit, rule.minProfitAmount) < 0) {
      // Raise target price so net profit clears minProfitAmount + fees
      const neededBeforeFee = addMoney(landedConverted, rule.minProfitAmount, rule.paymentFeeFixed);
      const divisor = Math.max(0.05, 1 - Number(rule.paymentFeePercent) / 100);
      targetPrice = multiplyMoneyByFactor(neededBeforeFee, (1 / divisor).toFixed(6));
      minProfitApplied = true;
    }
  }

  const rounded = manualOverridePrice
    ? addMoney(manualOverridePrice)
    : applyPriceRounding(targetPrice, rule.roundingRule);

  const estimatedPaymentFee = addMoney(
    percentageOfMoney(rounded, rule.paymentFeePercent),
    rule.paymentFeeFixed
  );
  const estimatedGrossProfit = subtractMoney(
    subtractMoney(rounded, landedConverted),
    estimatedPaymentFee
  );

  const roundedMinor = toMinorUnits(rounded);
  const profitMinor = toMinorUnits(estimatedGrossProfit);
  const marginPercent =
    roundedMinor > 0n ? ((Number(profitMinor) / Number(roundedMinor)) * 100).toFixed(1) : "0.0";

  return {
    supplierCostUsd: addMoney(supplierCost),
    shippingCostUsd: addMoney(shippingCost),
    landedCostConverted: landedConverted,
    rawTargetPrice: targetPrice,
    roundedSellingPrice: rounded,
    estimatedPaymentFee,
    estimatedGrossProfit,
    marginPercent,
    minProfitApplied,
  };
}
