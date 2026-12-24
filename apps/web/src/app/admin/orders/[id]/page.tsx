import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@tramea/database";
import { formatMoney, ORDER_STATUS_LABELS } from "@tramea/shared";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: true,
      payments: true,
      refunds: true,
      supplierOrders: { include: { supplier: true, shipment: true } },
      statusEvents: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();

  const addr = order.shippingAddress as Record<string, string>;

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="text-xs uppercase tracking-[0.12em] text-[#635a52] hover:text-[#161311]">
        ← Back to Orders
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d6cec2] pb-4">
        <div>
          <h1 className="font-mono text-2xl font-bold">{order.orderNumber}</h1>
          <p className="text-xs text-[#635a52]">
            {order.customerName} · {order.customerEmail} · {order.isDemo ? "DEMO SANDBOX" : "LIVE"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="bg-[#161311] px-3 py-1 text-[11px] font-semibold uppercase text-[#f7f4ef]">
            {ORDER_STATUS_LABELS[order.status]}
          </span>
          <span className="bg-[#efeae1] px-3 py-1 text-[11px] font-semibold text-[#2b241d]">
            PAYMENT: {order.paymentStatus}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="border border-[#d6cec2] bg-white p-5 text-xs space-y-1.5">
          <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Shipping Destination</h2>
          <p className="font-semibold">{order.customerName}</p>
          <p>{addr.line1}</p>
          {addr.line2 && <p>{addr.line2}</p>}
          <p>{[addr.city, addr.state, addr.postalCode].filter(Boolean).join(", ")}</p>
          <p>{addr.country}</p>
          <p className="font-mono text-[#635a52]">{order.customerPhone}</p>
        </div>
        <div className="border border-[#d6cec2] bg-white p-5 text-xs space-y-2">
          <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Financial Reconciliation</h2>
          <div className="flex justify-between"><span>Subtotal</span><span className="font-mono">{formatMoney(order.subtotal.toString(), order.currency)}</span></div>
          <div className="flex justify-between"><span>Shipping</span><span className="font-mono">{formatMoney(order.shippingAmount.toString(), order.currency)}</span></div>
          <div className="flex justify-between"><span>Tax</span><span className="font-mono">{formatMoney(order.taxAmount.toString(), order.currency)}</span></div>
          <div className="flex justify-between border-t border-[#d6cec2] pt-2 font-bold"><span>Total Paid</span><span className="font-mono">{formatMoney(order.totalAmount.toString(), order.currency)}</span></div>
          <div className="flex justify-between text-[#2b241d] font-semibold"><span>Est. Gross Profit</span><span className="font-mono">{formatMoney(order.estimatedGrossProfit.toString(), order.currency)}</span></div>
        </div>
        <div className="border border-[#d6cec2] bg-white p-5 text-xs space-y-2">
          <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Linked Supplier Orders</h2>
          {order.supplierOrders.length === 0 ? (
            <p className="text-[#635a52]">No supplier order created yet.</p>
          ) : (
            order.supplierOrders.map((so) => (
              <div key={so.id} className="border border-[#ede8df] bg-[#f7f4ef] p-3">
                <p className="font-mono font-semibold">{so.supplierOrderNumber} · {so.status}</p>
                <p className="text-[#635a52]">{so.supplier.name}</p>
                <p className="font-mono mt-1">Ext: {so.externalOrderId ?? "—"}</p>
                {so.shipment && <p className="font-mono text-[#2b241d]">TRK: {so.shipment.trackingNumber}</p>}
              </div>
            ))
          )}
          <Link href="/admin/supplier-orders" className="block pt-2 font-semibold text-[#a83823] hover:underline">
            Manage in Supplier Queue →
          </Link>
        </div>
      </div>

      <div className="border border-[#d6cec2] bg-white p-5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">Order Items</h2>
        <ul className="mt-3 divide-y divide-[#d6cec2] text-xs">
          {order.items.map((it) => (
            <li key={it.id} className="flex justify-between py-3">
              <div>
                <p className="font-semibold">{it.productTitle}</p>
                <p className="font-mono text-[11px] text-[#635a52]">{it.sku} · {it.variantLabel} × {it.quantity}</p>
              </div>
              <div className="text-right font-mono">
                <p>{formatMoney(it.lineTotal.toString(), it.currency)}</p>
                <p className="text-[10px] text-[#635a52]">Cost snapshot: ${it.supplierCostSnapshot.toString()}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="border border-[#d6cec2] bg-white p-5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">State Transition Timeline</h2>
        <ul className="mt-3 space-y-2 border-l-2 border-[#8e6e3f] pl-4 text-xs">
          {order.statusEvents.map((ev) => (
            <li key={ev.id}>
              <span className="font-mono font-semibold">{ev.fromStatus ?? "START"} → {ev.toStatus}</span>
              <span className="ml-2 text-[#635a52]">{ev.reason}</span>
              <span className="ml-2 font-mono text-[10px] text-[#635a52]">({new Date(ev.createdAt).toLocaleString()})</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
