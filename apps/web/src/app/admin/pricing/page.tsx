"use client";

import React, { useEffect, useState } from "react";
import { Calculator } from "lucide-react";
import { formatMoney } from "@tramea/shared";

interface RuleRow {
  id: string;
  name: string;
  scope: string;
  markupType: string;
  markupValue: string;
  includeShipping: boolean;
  minProfitAmount: string;
  roundingRule: string;
  priority: number;
  isActive: boolean;
}

interface SimResult {
  supplierCostUsd: string;
  shippingCostUsd: string;
  landedCostConverted: string;
  roundedSellingPrice: string;
  estimatedPaymentFee: string;
  estimatedGrossProfit: string;
  marginPercent: string;
  minProfitApplied: boolean;
  tierLabel?: string;
}

interface TierRow {
  upTo: string | null;
  mode: string;
  value: string;
  label: string;
}

export default function AdminPricingPage() {
  const [rules, setRules] = useState<RuleRow[]>([]);
  const [tiers, setTiers] = useState<TierRow[]>([]);
  const [simMode, setSimMode] = useState<"TIERED" | "CUSTOM">("TIERED");
  const [cost, setCost] = useState("10.00");
  const [shipping, setShipping] = useState("0.00");
  const [markupType, setMarkupType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [markupValue, setMarkupValue] = useState("140.00");
  const [roundingRule, setRoundingRule] = useState<"END_99" | "END_95" | "WHOLE" | "NEAREST_5" | "NONE">("END_99");
  const [minProfit, setMinProfit] = useState("10.00");
  const [sim, setSim] = useState<SimResult | null>(null);

  async function loadRules() {
    const res = await fetch("/api/admin/pricing-rules");
    if (res.ok) {
      const d = (await res.json()) as { rules: RuleRow[]; tieredSchedule?: TierRow[] };
      setRules(d.rules);
      setTiers(d.tieredSchedule ?? []);
    }
  }

  useEffect(() => {
    void loadRules();
  }, []);

  async function simulate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/pricing-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        simMode === "TIERED"
          ? { mode: "simulate-tiered", cost, shipping, roundingRule }
          : {
              mode: "simulate",
              name: "Simulator",
              scope: "GLOBAL",
              cost,
              shipping,
              markupType,
              markupValue,
              includeShipping: true,
              currencyConversionRate: "1.00",
              paymentFeePercent: "2.90",
              paymentFeeFixed: "0.30",
              minProfitAmount: minProfit,
              roundingRule,
            }
      ),
    });
    const d = (await res.json()) as { breakdown?: SimResult };
    if (d.breakdown) setSim(d.breakdown);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pricing Rules &amp; Margin Engine</h1>
        <p className="text-xs text-[#635a52]">
          Decimal-safe markup, shipping inclusion, fee deduction, minimum profit floor, and rounding rules.
        </p>
      </div>

      {/* Active Tiered Automatic Schedule */}
      {tiers.length > 0 && (
        <div className="border border-[#161311] bg-white p-6 space-y-3">
          <div>
            <span className="bg-[#e5ece7] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#2f5d46]">
              ACTIVE IN IMPORTER
            </span>
            <h2 className="mt-2 text-xs font-semibold uppercase tracking-[0.14em]">
              Automatic Progressive Tiered Profit Schedule
            </h2>
            <p className="mt-1 text-xs text-[#635a52]">
              Applied automatically to every AliExpress variant on preview &amp; publish — zero price cliffs and guaranteed &ge; $10.00 net profit on items under $15.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {tiers.map((t) => (
              <div key={t.label} className="border border-[#d6cec2] bg-[#f7f4ef] p-3 text-xs">
                <p className="font-mono text-[10px] uppercase text-[#6e542e]">
                  {t.upTo ? `Up to $${t.upTo}` : "Above $200"}
                </p>
                <p className="mt-1 font-semibold">
                  {t.mode === "FIXED_BASE_PROFIT" ? `+$${t.value} net profit` : `+${t.value}% on band`}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Profit Simulator */}
      <form onSubmit={simulate} className="grid gap-6 border border-[#161311] bg-white p-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#a83823]">
              <Calculator className="h-4 w-4" /> Interactive Profit Simulator
            </h2>
            <div className="flex gap-1.5">
              {(["TIERED", "CUSTOM"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSimMode(m)}
                  className={`border px-2.5 py-1 text-[10px] font-semibold uppercase ${
                    simMode === m ? "border-[#161311] bg-[#161311] text-white" : "border-[#d6cec2] text-[#635a52]"
                  }`}
                >
                  {m === "TIERED" ? "Auto Tiered" : "Custom Rule"}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[10px] font-semibold uppercase text-[#635a52]">Supplier Cost ($)</label>
              <input value={cost} onChange={(e) => setCost(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-[#635a52]">Shipping ($)</label>
              <input value={shipping} onChange={(e) => setShipping(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-[#635a52]">Min Profit ($)</label>
              <input value={minProfit} onChange={(e) => setMinProfit(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-[#635a52]">Markup Type</label>
              <select value={markupType} onChange={(e) => setMarkupType(e.target.value as "PERCENTAGE" | "FIXED")} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm">
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed ($)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-[#635a52]">Markup Value</label>
              <input value={markupValue} onChange={(e) => setMarkupValue(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-[#635a52]">Rounding Rule</label>
              <select value={roundingRule} onChange={(e) => setRoundingRule(e.target.value as typeof roundingRule)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm">
                <option value="END_99">.99 Ending</option>
                <option value="END_95">.95 Ending</option>
                <option value="WHOLE">Whole Dollar</option>
                <option value="NEAREST_5">Nearest $5</option>
                <option value="NONE">Exact</option>
              </select>
            </div>
          </div>
          <button type="submit" className="bg-[#161311] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#a83823]">
            Calculate Margin Breakdown
          </button>
        </div>

        <div className="bg-[#ede8df] p-5 lg:col-span-5 text-xs space-y-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Projected Unit Economics</p>
          {sim ? (
            <>
              <div className="flex justify-between"><span>Landed Cost</span><span className="font-mono">{formatMoney(sim.landedCostConverted, "USD")}</span></div>
              <div className="flex justify-between"><span>Est. Payment Fee (2.9% + $0.30)</span><span className="font-mono">{formatMoney(sim.estimatedPaymentFee, "USD")}</span></div>
              <div className="flex justify-between border-t border-[#b5aa9a] pt-2 text-sm font-bold">
                <span>Selling Price</span><span className="font-mono">{formatMoney(sim.roundedSellingPrice, "USD")}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[#2f5d46]">
                <span>Est. Gross Profit ({sim.marginPercent}%)</span><span className="font-mono">{formatMoney(sim.estimatedGrossProfit, "USD")}</span>
              </div>
              {sim.tierLabel && <p className="text-[10px] font-mono text-[#6e542e]">Band: {sim.tierLabel}</p>}
              {sim.minProfitApplied && <p className="text-[10px] text-[#7c4f0b]">Minimum profit floor guaranteed automatically.</p>}
            </>
          ) : (
            <p className="text-[#635a52]">Click Calculate to inspect landed cost, fee deduction, rounding, and profit margin.</p>
          )}
        </div>
      </form>

      {/* Active Rules Table */}
      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">Rule Name</th>
              <th className="px-4 py-3">Scope</th>
              <th className="px-4 py-3">Markup</th>
              <th className="px-4 py-3">Min Profit</th>
              <th className="px-4 py-3">Rounding</th>
              <th className="px-4 py-3">Priority</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {rules.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold">{r.name}</td>
                <td className="px-4 py-3 font-mono text-[11px]">{r.scope}</td>
                <td className="px-4 py-3 font-mono">{r.markupType === "PERCENTAGE" ? `${r.markupValue}%` : `$${r.markupValue}`}</td>
                <td className="px-4 py-3 font-mono">${r.minProfitAmount}</td>
                <td className="px-4 py-3 font-mono">{r.roundingRule}</td>
                <td className="px-4 py-3 font-mono">{r.priority}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
