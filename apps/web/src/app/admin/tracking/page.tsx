import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminTrackingPage() {
  const shipments = await db.shipment.findMany({
    orderBy: { createdAt: "desc" },
    include: { order: true, supplierOrder: true, events: { orderBy: { occurredAt: "desc" } } },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Shipment Tracking</h1>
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
                <div className="flex gap-2">
                  <span className="bg-[#ede8df] px-2 py-0.5 font-mono text-[10px]">ORD: {s.order.orderNumber}</span>
                  <span className="bg-[#e5ece7] px-2 py-0.5 text-[10px] font-semibold text-[#2f5d46]">{s.status}</span>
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
