import React from "react";
import { db } from "@tramea/database";
import { TriggerSyncButton } from "@/components/trigger-sync-button";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  const rows = await db.inventory.findMany({
    take: 100,
    orderBy: { localStock: "asc" },
    include: { variant: { include: { product: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory Synchronization</h1>
          <p className="text-xs text-[#635a52]">Compares local stock against simulated mock supplier stock levels.</p>
        </div>
        <TriggerSyncButton queueName="inventory-sync" label="Run Demo Inventory Sync" />
      </div>

      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Product / Variant</th>
              <th className="px-4 py-3 text-right">Local Stock</th>
              <th className="px-4 py-3 text-right">Supplier Stock</th>
              <th className="px-4 py-3">Last Synced</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {rows.map((inv) => (
              <tr key={inv.id}>
                <td className="px-4 py-2.5 font-mono text-[11px]">{inv.variant.sku}</td>
                <td className="px-4 py-2.5">
                  <span className="font-medium">{inv.variant.product.title}</span>{" "}
                  <span className="text-[#635a52]">({inv.variant.title})</span>
                </td>
                <td className={`px-4 py-2.5 text-right font-mono font-semibold ${inv.localStock === 0 ? "text-[#8b1e24]" : inv.localStock <= 5 ? "text-[#7c4f0b]" : ""}`}>
                  {inv.localStock}
                </td>
                <td className="px-4 py-2.5 text-right font-mono">{inv.supplierStock}</td>
                <td className="px-4 py-2.5 font-mono text-[10px] text-[#635a52]">
                  {inv.lastSyncedAt ? new Date(inv.lastSyncedAt).toLocaleString() : "Never"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
