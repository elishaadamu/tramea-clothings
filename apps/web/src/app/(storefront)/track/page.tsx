"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Package, Search } from "lucide-react";
import { formatMoney } from "@tramea/shared";

interface TrackingPayload {
  orderNumber: string;
  statusLabel: string;
  placedAt: string;
  currency: string;
  totalAmount: string;
  itemCount: number;
  isDemo: boolean;
  items: Array<{ title: string; variantLabel: string; quantity: number; lineTotal: string; imageUrl: string | null }>;
  shipment: {
    trackingNumber: string;
    carrier: string;
    status: string;
    estimatedDeliveryAt: string | null;
    events: Array<{ status: string; location: string; description: string; occurredAt: string }>;
  } | null;
}

function TrackContent() {
  const sp = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(sp.get("order") ?? "");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TrackingPayload | null>(null);

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const qs = new URLSearchParams({ order: orderNumber.trim().toUpperCase() });
      if (email.trim()) qs.set("email", email.trim());
      const res = await fetch(`/api/track?${qs.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as TrackingPayload & { error?: string };
      if (!res.ok) setError(json.error ?? "Order not found");
      else setData(json);
    } catch {
      setError("Could not reach tracking service.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-16 lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">Order Concierge</p>
      <h1 className="mt-2 font-serif text-4xl font-medium">Track Your Order</h1>
      <p className="mt-2 text-sm text-[#635a52]">Enter your TRAMÉA order reference (e.g. <span className="font-mono">ORD-10002</span>) and checkout email.</p>

      <form onSubmit={lookup} className="mt-8 grid gap-4 border border-[#d6cec2] bg-white p-6 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">Order Number</label>
          <input required value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="ORD-10002" className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 font-mono text-sm uppercase" />
        </div>
        <div className="sm:col-span-5">
          <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">Email Address</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="amara@tramea.example" className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
        </div>
        <div className="flex items-end sm:col-span-2">
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-1.5 bg-[#161311] py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823]">
            <Search className="h-3.5 w-3.5" /> Track
          </button>
        </div>
      </form>

      {error && <div className="mt-6 border border-[#8b1e24] bg-[#f3e3e4] px-4 py-3 text-xs text-[#8b1e24]">{error}</div>}

      {data && (
        <div className="mt-8 space-y-6 border border-[#d6cec2] bg-white p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d6cec2] pb-5">
            <div>
              <p className="font-mono text-lg font-semibold">{data.orderNumber}</p>
              <p className="text-xs text-[#635a52]">Placed {new Date(data.placedAt).toLocaleDateString()} · {data.itemCount} item{data.itemCount > 1 ? "s" : ""} · {formatMoney(data.totalAmount, data.currency)}</p>
            </div>
            <span className="clip-facet-badge bg-[#161311] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f7f4ef]">{data.statusLabel}</span>
          </div>
          {data.shipment ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#ede8df] p-4 text-xs">
                <div className="flex items-center gap-2"><Package className="h-4 w-4 text-[#a83823]" /><span className="font-semibold">{data.shipment.carrier}</span></div>
                <span className="font-mono font-semibold">{data.shipment.trackingNumber}</span>
              </div>
              <ol className="mt-6 space-y-5 border-l-2 border-[#8e6e3f] pl-5">
                {data.shipment.events.map((ev, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[27px] top-1 h-3 w-3 border-2 border-[#8e6e3f] bg-[#f7f4ef]" />
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#161311]">{ev.location}</p>
                    <p className="mt-1 text-sm text-[#3f3833]">{ev.description}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#635a52]">{new Date(ev.occurredAt).toLocaleString()}</p>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <p className="bg-[#ede8df] p-4 text-sm text-[#3f3833]">Your pieces are currently being prepared by the TRAMÉA atelier. Tracking events will appear here as soon as dispatch completes.</p>
          )}
          <div className="border-t border-[#d6cec2] pt-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Items in Parcel</h2>
            <ul className="mt-3 divide-y divide-[#d6cec2]">
              {data.items.map((it, idx) => (
                <li key={idx} className="flex items-center justify-between py-3 text-xs">
                  <div><p className="font-medium text-[#161311]">{it.title}</p><p className="text-[#635a52]">{it.variantLabel} × {it.quantity}</p></div>
                  <span className="font-mono">{formatMoney(it.lineTotal, data.currency)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="p-20 text-center text-sm text-[#635a52]">Loading tracker...</div>}>
      <TrackContent />
    </Suspense>
  );
}
