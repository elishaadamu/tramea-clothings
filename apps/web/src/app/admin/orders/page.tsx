import React from "react";
import Link from "next/link";
import { db } from "@tramea/database";
import { formatMoney, ORDER_STATUS_LABELS } from "@tramea/shared";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const orders = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
      supplierOrders: { select: { supplierOrderNumber: true, status: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Customer Orders</h1>
        <p className="text-xs text-[#635a52]">
          Customer ORD- references are financially independent from supplier SUP- orders.
        </p>
      </div>

      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Order Status</th>
              <th className="px-4 py-3">Supplier Order</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Est. Profit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {orders.map((o) => {
              const sup = o.supplierOrders[0];
              return (
                <tr key={o.id} className="hover:bg-[#f7f4ef]">
                  <td className="px-4 py-3 font-mono font-semibold">
                    <Link href={`/admin/orders/${o.id}`} className="text-[#a83823] hover:underline">
                      {o.orderNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{o.customerName}</p>
                    <p className="font-mono text-[10px] text-[#635a52]">{o.customerEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 text-[10px] font-semibold ${o.paymentStatus === "SUCCESS" ? "bg-[#efeae1] text-[#2b241d]" : "bg-[#f5ebdc] text-[#7c4f0b]"}`}>
                      {o.paymentStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-[11px]">{ORDER_STATUS_LABELS[o.status]}</td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {sup ? `${sup.supplierOrderNumber} (${sup.status})` : "Not created"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold">{formatMoney(o.totalAmount.toString(), o.currency)}</td>
                  <td className="px-4 py-3 text-right font-mono text-[#2b241d]">{formatMoney(o.estimatedGrossProfit.toString(), o.currency)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
