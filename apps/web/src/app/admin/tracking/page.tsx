"use client";

import React, { useEffect, useState } from "react";
import { Truck } from "lucide-react";

interface OrderOption {
  id: string;
  orderNumber: string;
  customerName: string;
  status: string;
}

interface ShipmentRow {
  id: string;
  trackingNumber: string;
  carrier: string;
  status: string;
  order: { id: string; orderNumber: string; customerName: string; status: string };
  events: Array<{ id: string; location: string; description: string; status: string; occurredAt: string }>;
}

export default function AdminTrackingPage() {
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [orders, setOrders] = useState<OrderOption[]>([]);
  const [orderId, setOrderId] = useState("");
  const [carrier, setCarrier] = useState("DHL Express");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [status, setStatus] = useState("IN_TRANSIT");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function load() {
    const res = await fetch("/api/admin/tracking");
    if (res.ok) {
      const d = (await res.json()) as { shipments: ShipmentRow[]; orders: OrderOption[] };
      setShipments(d.shipments);
      setOrders(d.orders);
      if (!orderId && d.orders[0]) setOrderId(d.orders[0].id);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitTracking(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, carrier, trackingNumber, status, location, description }),
      });
      const d = (await res.json()) as { error?: string; orderStatus?: string };
      if (!res.ok) {
        setMsg({ kind: "err", text: d.error ?? "Could not save tracking update." });
      } else {
        setMsg({
          kind: "ok",
          text:
            d.orderStatus === "DELIVERED"
              ? "Marked DELIVERED — delivery update & review invitation emails triggered."
              : "Tracking saved — customer tracking page and email updated.",
        });
        setLocation("");
        setDescription("");
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Shipment Tracking</h1>
        <p className="text-xs text-[#635a52]">
          Paste a real carrier tracking number (e.g. Cainiao, DHL, UPS, GIG Logistics) to update the customer&apos;s <span className="font-mono">/track</span> timeline and trigger shipping/delivery/review emails automatically.
        </p>
      </div>

      {msg && (
        <div
          className={`border px-4 py-2.5 text-xs ${
            msg.kind === "err"
              ? "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
              : "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
          }`}
        >
          {msg.text}
        </div>
      )}

      <form onSubmit={submitTracking} className="grid gap-3 border border-[#161311] bg-white p-6 text-xs sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a83823]">
          <Truck className="h-4 w-4" /> Add / Update Tracking Number &amp; Event
        </div>
        <div>
          <label className="text-[10px] font-semibold uppercase text-[#635a52]">Customer Order</label>
          <select required value={orderId} onChange={(e) => setOrderId(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-xs">
            {orders.length === 0 && <option value="">No eligible orders yet</option>}
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNumber} — {o.customerName} ({o.status})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[10px] font-semibold uppercase text-[#635a52]">Carrier</label>
          <input required value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Cainiao, DHL, FedEx, UPS..." className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-xs" />
        </div>
        <div>
          <label className="text-[10px] font-semibold uppercase text-[#635a52]">Tracking Number</label>
          <input required value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder="e.g. LP00123456789" className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-xs" />
        </div>
        <div>
          <label className="text-[10px] font-semibold uppercase text-[#635a52]">Shipment Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-xs">
            <option value="LABEL_CREATED">Label Created (Shipped)</option>
            <option value="IN_TRANSIT">In Transit</option>
            <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
            <option value="DELIVERED">Delivered (Sends Review Email)</option>
            <option value="EXCEPTION">Exception / Delay</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] font-semibold uppercase text-[#635a52]">Location (optional)</label>
          <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Lagos Sorting Hub" className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-xs" />
        </div>
        <div>
          <label className="text-[10px] font-semibold uppercase text-[#635a52]">Event Note (optional)</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Cleared customs" className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-xs" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3 pt-1">
          <button
            type="submit"
            disabled={saving || !orderId}
            className="bg-[#a83823] px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Tracking & Notify Buyer"}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {shipments.length === 0 ? (
          <p className="border border-[#d6cec2] bg-white p-8 text-xs text-[#635a52]">No shipments dispatched yet.</p>
        ) : (
          shipments.map((s) => (
            <div key={s.id} className="border border-[#d6cec2] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6cec2] pb-3 text-xs">
                <div>
                  <span className="font-mono font-bold">{s.trackingNumber}</span>
                  <span className="ml-3 text-[#635a52]">{s.carrier}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="bg-[#ede8df] px-2 py-0.5 font-mono text-[10px]">ORD: {s.order.orderNumber}</span>
                  <span className="bg-[#efeae1] px-2 py-0.5 text-[10px] font-semibold text-[#2b241d]">{s.status}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderId(s.order.id);
                      setCarrier(s.carrier);
                      setTrackingNumber(s.trackingNumber);
                      setStatus("DELIVERED");
                    }}
                    className="border border-[#161311] px-2 py-0.5 text-[10px] font-semibold uppercase hover:bg-[#161311] hover:text-white"
                  >
                    Mark Delivered
                  </button>
                </div>
              </div>
              <ul className="mt-3 space-y-2 border-l-2 border-[#8e6e3f] pl-4 text-xs">
                {s.events.map((ev) => (
                  <li key={ev.id}>
                    <span className="font-semibold">{ev.location}:</span> {ev.description}
                    <span className="ml-2 font-mono text-[10px] text-[#635a52]">{new Date(ev.occurredAt).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
