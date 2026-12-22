import React from "react";
import { db } from "@tramea/database";
import { formatMoney } from "@tramea/shared";

export const dynamic = "force-dynamic";

export default async function AdminRefundsPage() {
  const refunds = await db.refund.findMany({
    orderBy: { createdAt: "desc" },
    include: { order: { select: { orderNumber: true, customerEmail: true } } },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Refunds</h1>
      {refunds.length === 0 ? (
        <div className="border border-[#d6cec2] bg-white p-10 text-center text-xs text-[#635a52]">
          No refunds have been issued yet. Initiate sandbox refunds via the API or order reconciliation panel.
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#d6cec2] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
              <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-[#d6cec2]">
              {refunds.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono font-semibold">{r.order.orderNumber}</td>
                  <td className="px-4 py-3">{r.reason}</td>
                  <td className="px-4 py-3 font-mono text-[10px]">{r.status}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatMoney(r.amount.toString(), r.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
