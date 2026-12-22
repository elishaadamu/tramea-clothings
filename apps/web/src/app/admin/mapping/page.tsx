import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminMappingPage() {
  const mappings = await db.productMapping.findMany({
    take: 80,
    orderBy: { createdAt: "desc" },
    include: {
      supplier: true,
      storeVariant: { include: { product: true } },
      supplierVariant: { include: { supplierProduct: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Product &amp; Variant Mapping</h1>
        <p className="text-xs text-[#635a52]">
          Explicit links between TRAMÉA store SKUs and external supplier SKUs. Supports multiple suppliers per store variant.
        </p>
      </div>

      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">Store SKU</th>
              <th className="px-4 py-3">Product &amp; Option</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Supplier SKU</th>
              <th className="px-4 py-3">Cost</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {mappings.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-mono text-[11px] font-semibold">{m.storeVariant.sku}</td>
                <td className="px-4 py-3">
                  <p className="font-medium">{m.storeVariant.product.title}</p>
                  <p className="text-[#635a52]">{m.storeVariant.title}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="bg-[#f5ebdc] px-2 py-0.5 font-mono text-[10px] text-[#7c4f0b]">
                    {m.supplier.isDemo ? "DEMO" : m.supplier.code}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-[11px]">{m.supplierVariant.sku}</td>
                <td className="px-4 py-3 font-mono">${m.supplierVariant.costPrice.toString()} + ${m.supplierVariant.shippingCost.toString()}</td>
                <td className="px-4 py-3">
                  <span className="bg-[#e5ece7] px-2 py-0.5 text-[10px] font-semibold text-[#2f5d46]">
                    {m.mappingStatus} {m.isPrimary ? "· PRIMARY" : ""}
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
