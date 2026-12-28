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
  categorySlug?: string | null;
  categoryName?: string | null;
}

export function PromoBannerCodes({ promos }: { promos: PublicPromoCode[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  function handleCopy(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopied(code);
    window.setTimeout(() => setCopied((cur) => (cur === code ? null : cur)), 2000);
  }

  return (
    <div className="mt-5 grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
      {promos.map((p, idx) => {
        const valueLabel =
          p.discountType === "PERCENTAGE"
            ? `${Number(p.discountValue)}% off`
            : `$${Number(p.discountValue).toFixed(0)} off`;
        const minNum = Number(p.minOrderAmount);
        const isOddLast = promos.length % 2 === 1 && idx === promos.length - 1;
        return (
          <button
            key={p.code}
            type="button"
            onClick={() => handleCopy(p.code)}
            className={`flex min-w-0 items-center justify-between gap-2 border border-[#8e6e3f] bg-[#241f1c] px-3 py-2.5 text-left transition hover:border-[#d6c4a4] hover:bg-[#2d2723] sm:inline-flex sm:justify-start sm:gap-3 sm:px-4 ${
              isOddLast ? "col-span-2 sm:col-span-1" : ""
            }`}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-xs tracking-[0.1em] text-[#fbf9f6] sm:tracking-[0.14em]">
                {p.code}
              </p>
              <p className="mt-0.5 text-[10px] font-light leading-snug text-[#d6cec2]">
                {valueLabel}
                {p.categoryName ? ` · ${p.categoryName}` : " · Storewide"}
                {minNum > 0 ? ` · $${minNum.toFixed(0)}+` : ""}
              </p>
            </div>
            {copied === p.code ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-[#d6c4a4]" strokeWidth={1.5} />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0 text-[#b89a6a]" strokeWidth={1.4} />
            )}
          </button>
        );
      })}
    </div>
  );
}
