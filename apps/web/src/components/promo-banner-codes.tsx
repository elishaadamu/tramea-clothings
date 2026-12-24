"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export interface PublicPromoCode {
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minOrderAmount: string;
  expiresAt: string | null;
}

export function PromoBannerCodes({ promos }: { promos: PublicPromoCode[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  function handleCopy(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopied(code);
    window.setTimeout(() => setCopied((cur) => (cur === code ? null : cur)), 2000);
  }

  return (
    <div className="mt-5 flex flex-wrap gap-3">
      {promos.map((p) => {
        const valueLabel =
          p.discountType === "PERCENTAGE"
            ? `${Number(p.discountValue)}% off`
            : `$${Number(p.discountValue).toFixed(0)} off`;
        const minNum = Number(p.minOrderAmount);
        return (
          <button
            key={p.code}
            type="button"
            onClick={() => handleCopy(p.code)}
            className="inline-flex items-center gap-3 border border-[#8e6e3f] bg-[#241f1c] px-4 py-2.5 text-left transition hover:border-[#d6c4a4] hover:bg-[#2d2723]"
          >
            <div>
              <p className="font-mono text-xs tracking-[0.14em] text-[#fbf9f6]">
                {p.code}
              </p>
              <p className="mt-0.5 text-[10px] font-light text-[#d6cec2]">
                {valueLabel}
                {minNum > 0 ? ` · orders $${minNum.toFixed(0)}+` : ""}
              </p>
            </div>
            {copied === p.code ? (
              <Check className="h-3.5 w-3.5 text-[#d6c4a4]" strokeWidth={1.5} />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#b89a6a]" strokeWidth={1.4} />
            )}
          </button>
        );
      })}
    </div>
  );
}
