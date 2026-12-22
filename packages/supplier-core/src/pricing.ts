import {
  addMoney,
  applyPriceRounding,
  compareMoney,
  multiplyMoneyByFactor,
  percentageOfMoney,
  subtractMoney,
  toMinorUnits,
} from "@tramea/shared";
import type { PricingBreakdown, PricingRuleInput } from "./types";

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
