import React from "react";
import { db } from "@tramea/database";
import { formatMoney } from "@tramea/shared";

export const dynamic = "force-dynamic";

export default async function AdminVariantsPage() {
  const variants = await db.productVariant.findMany({
    take: 100,
    orderBy: { sku: "asc" },
    include: { product: true, inventory: true },
  });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Variants &amp; SKU Registry</h1>
      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Option</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Availability</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {variants.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-2.5 font-mono text-[11px]">{v.sku}</td>
                <td className="px-4 py-2.5 font-medium">{v.product.title}</td>
                <td className="px-4 py-2.5">{v.title}</td>
                <td className="px-4 py-2.5 font-mono">{formatMoney(v.price.toString(), v.currency)}</td>
                <td className="px-4 py-2.5 font-mono">{v.inventory?.localStock ?? 0}</td>
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 text-[10px] font-semibold ${v.availabilityStatus === "OUT_OF_STOCK" ? "bg-[#f3e3e4] text-[#8b1e24]" : v.availabilityStatus === "LOW_STOCK" ? "bg-[#f5ebdc] text-[#7c4f0b]" : "bg-[#e5ece7] text-[#2f5d46]"}`}>
                    {v.availabilityStatus}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
