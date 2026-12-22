import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminDiscountsPage() {
  const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Discounts &amp; Promo Codes</h1>
      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Description</th><th className="px-4 py-3">Value</th><th className="px-4 py-3">Min Order</th><th className="px-4 py-3">Used</th><th className="px-4 py-3">Active</th></tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-mono font-bold text-[#a83823]">{c.code}</td>
                <td className="px-4 py-3">{c.description}</td>
                <td className="px-4 py-3 font-mono">{c.discountType === "PERCENTAGE" ? `${c.discountValue.toString()}%` : `$${c.discountValue.toString()}`}</td>
                <td className="px-4 py-3 font-mono">${c.minOrderAmount.toString()}</td>
                <td className="px-4 py-3 font-mono">{c.usedCount}{c.usageLimit ? `/${c.usageLimit}` : ""}</td>
                <td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold ${c.isActive ? "bg-[#e5ece7] text-[#2f5d46]" : "bg-[#ede8df] text-[#635a52]"}`}>{c.isActive ? "ACTIVE" : "PAUSED"}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
