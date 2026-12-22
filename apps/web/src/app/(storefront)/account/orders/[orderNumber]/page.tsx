import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@tramea/database";
import { CUSTOMER_FACING_STATUS_LABELS, formatMoney } from "@tramea/shared";
import { requireCustomerPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const session = await requireCustomerPage("/login");
  const { orderNumber } = await params;

  const order = await db.order.findUnique({
    where: { orderNumber },
    include: {
      items: true,
      shipments: { include: { events: { orderBy: { occurredAt: "desc" } } }, take: 1 },
    },
  });

  if (!order) notFound();
  // Enforce strict customer data isolation!
  if (order.userId !== session.userId && !session.isAdmin) notFound();

  const addr = order.shippingAddress as Record<string, string>;
  const shipment = order.shipments[0];

  return (
    <div className="mx-auto max-w-4xl px-6 py-14 lg:px-10">
      <Link href="/account" className="text-xs uppercase tracking-[0.12em] text-[#635a52] hover:text-[#161311]">
        ← Back to Account
      </Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#d6cec2] pb-5">
        <div>
          <h1 className="font-mono text-2xl font-semibold">{order.orderNumber}</h1>
          <p className="mt-1 text-xs text-[#635a52]">Placed on {new Date(order.createdAt).toLocaleString()}</p>
        </div>
        <span className="clip-facet-badge bg-[#161311] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f7f4ef]">
          {CUSTOMER_FACING_STATUS_LABELS[order.status]}
        </span>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="border border-[#d6cec2] bg-white p-6 text-xs space-y-1.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Delivery Address</h2>
          <p className="font-semibold text-[#161311]">{order.customerName}</p>
          <p>{addr.line1}</p>
          {addr.line2 && <p>{addr.line2}</p>}
          <p>{[addr.city, addr.state, addr.postalCode].filter(Boolean).join(", ")}</p>
          <p>{addr.country}</p>
        </div>
        <div className="border border-[#d6cec2] bg-white p-6 text-xs space-y-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Summary</h2>
          <div className="flex justify-between"><span>Subtotal</span><span className="font-mono">{formatMoney(order.subtotal.toString(), order.currency)}</span></div>
          <div className="flex justify-between"><span>Shipping</span><span className="font-mono">{formatMoney(order.shippingAmount.toString(), order.currency)}</span></div>
          <div className="flex justify-between"><span>Discount</span><span className="font-mono">-{formatMoney(order.discountAmount.toString(), order.currency)}</span></div>
          <div className="flex justify-between border-t border-[#d6cec2] pt-2 text-sm font-semibold">
            <span>Total</span><span className="font-mono">{formatMoney(order.totalAmount.toString(), order.currency)}</span>
          </div>
        </div>
      </div>

      <div className="mt-8 border border-[#d6cec2] bg-white p-6">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Items</h2>
        <ul className="mt-4 divide-y divide-[#d6cec2]">
          {order.items.map((it) => (
            <li key={it.id} className="flex items-center justify-between py-3 text-xs">
              <div>
                <p className="font-medium text-[#161311]">{it.productTitle}</p>
                <p className="text-[#635a52]">{it.variantLabel} × {it.quantity}</p>
              </div>
              <span className="font-mono">{formatMoney(it.lineTotal.toString(), it.currency)}</span>
            </li>
          ))}
        </ul>
      </div>

      {shipment && (
        <div className="mt-8 border border-[#d6cec2] bg-white p-6">
          <div className="flex flex-wrap justify-between gap-2 border-b border-[#d6cec2] pb-3 text-xs">
            <span className="font-semibold">{shipment.carrier}</span>
            <span className="font-mono">{shipment.trackingNumber}</span>
          </div>
          <ol className="mt-4 space-y-3 border-l-2 border-[#8e6e3f] pl-4 text-xs">
            {shipment.events.map((ev) => (
              <li key={ev.id}>
                <p className="font-semibold">{ev.location}</p>
                <p className="text-[#3f3833]">{ev.description}</p>
                <p className="font-mono text-[10px] text-[#635a52]">{new Date(ev.occurredAt).toLocaleString()}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
