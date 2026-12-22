import React from "react";
import { db } from "@tramea/database";
import { formatMoney } from "@tramea/shared";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const payments = await db.payment.findMany({
    orderBy: { createdAt: "desc" },
    include: { order: { select: { orderNumber: true, customerEmail: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments Ledger</h1>
        <p className="text-xs text-[#635a52]">Server-verified transactions and webhook confirmation status.</p>
      </div>
      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Provider</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Webhook</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Fee Est.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-[11px]">{p.providerReference}</td>
                <td className="px-4 py-3 font-mono">{p.order.orderNumber}</td>
                <td className="px-4 py-3 font-mono text-[10px]">{p.provider}</td>
                <td className="px-4 py-3">
                  <span className="bg-[#e5ece7] px-2 py-0.5 text-[10px] font-semibold text-[#2f5d46]">{p.status}</span>
                </td>
                <td className="px-4 py-3 font-mono text-[10px]">{p.webhookVerified ? "VERIFIED" : "SYNC"}</td>
                <td className="px-4 py-3 text-right font-mono font-semibold">{formatMoney(p.amount.toString(), p.currency)}</td>
                <td className="px-4 py-3 text-right font-mono text-[#635a52]">{formatMoney(p.feeEstimate.toString(), p.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
