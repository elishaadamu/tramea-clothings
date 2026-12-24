"use client";

import React, { useEffect, useState } from "react";
import { formatMoney } from "@tramea/shared";

interface SupplierOrderRow {
  id: string;
  supplierOrderNumber: string;
  externalOrderId: string | null;
  status: string;
  paymentStatus: string;
  fulfilmentStatus: string;
  supplierTotal: string;
  currency: string;
  retryCount: number;
  lastError: string | null;
  isDemo: boolean;
  order: { id: string; orderNumber: string; customerName: string; status: string };
  supplier: { name: string; code: string };
  shipment: { trackingNumber: string; status: string } | null;
}

export default function AdminSupplierOrdersPage() {
  const [rows, setRows] = useState<SupplierOrderRow[]>([]);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/supplier-orders-list");
    if (res.ok) {
      const d = (await res.json()) as { supplierOrders: SupplierOrderRow[] };
      setRows(d.supplierOrders);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function act(id: string, action: string, simulateFailure = false) {
    setBusyId(id);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/supplier-orders/${id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, simulateFailure }),
      });
      const d = (await res.json()) as { error?: string; executionMode?: string };
      if (!res.ok) setMsg({ kind: "err", text: d.error ?? "Action failed" });
      else setMsg({ kind: "ok", text: `Action "${action}" completed cleanly${d.executionMode ? ` (${d.executionMode})` : ""}.` });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="bg-[#f5ebdc] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#7c4f0b]">
          MANUAL APPROVAL REQUIRED · DEMO SUPPLIER ONLY
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Supplier Orders &amp; Fulfillment</h1>
        <p className="text-xs text-[#635a52]">
          Independent SUP-50001 records separated from customer ORD-10001 payments. Approve, submit, test failure recovery, and sync tracking.
        </p>
      </div>

      {msg && (
        <div className={`border px-4 py-3 text-xs ${msg.kind === "ok" ? "border-[#2b241d] bg-[#efeae1] text-[#2b241d]" : "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"}`}>
          {msg.text}
        </div>
      )}

      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[920px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">Supplier Order</th>
              <th className="px-4 py-3">Customer Order</th>
              <th className="px-4 py-3">External ID</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Total Cost</th>
              <th className="px-4 py-3">Tracking</th>
              <th className="px-4 py-3 text-right">Workflow Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {rows.map((so) => (
              <tr key={so.id} className="align-top">
                <td className="px-4 py-3 font-mono font-semibold">
                  {so.supplierOrderNumber}
                  {so.isDemo && <span className="ml-1.5 bg-[#f5ebdc] px-1 py-0.5 text-[9px] text-[#7c4f0b]">DEMO</span>}
                  {so.lastError && <p className="mt-1 max-w-xs font-sans text-[10px] font-normal text-[#8b1e24]">{so.lastError}</p>}
                </td>
                <td className="px-4 py-3">
                  <p className="font-mono font-semibold">{so.order.orderNumber}</p>
                  <p className="text-[#635a52]">{so.order.customerName}</p>
                </td>
                <td className="px-4 py-3 font-mono text-[11px]">{so.externalOrderId ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${so.status === "FAILED" ? "bg-[#f3e3e4] text-[#8b1e24]" : so.status === "DELIVERED" || so.status === "SUBMITTED" || so.status === "SHIPPED" ? "bg-[#efeae1] text-[#2b241d]" : "bg-[#f5ebdc] text-[#7c4f0b]"}`}>
                    {so.status}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono">{formatMoney(so.supplierTotal, so.currency)}</td>
                <td className="px-4 py-3 font-mono text-[11px]">{so.shipment?.trackingNumber ?? "—"}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {so.status === "AWAITING_APPROVAL" && (
                      <button
                        type="button"
                        disabled={busyId === so.id}
                        onClick={() => void act(so.id, "APPROVE")}
                        className="bg-[#161311] px-2.5 py-1 text-[10px] font-semibold uppercase text-white hover:bg-[#a83823]"
                      >
                        Approve
                      </button>
                    )}
                    {so.status === "APPROVED" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === so.id}
                          onClick={() => void act(so.id, "SUBMIT", false)}
                          className="bg-[#2b241d] px-2.5 py-1 text-[10px] font-semibold uppercase text-white"
                        >
                          Submit (Mock)
                        </button>
                        <button
                          type="button"
                          disabled={busyId === so.id}
                          onClick={() => void act(so.id, "SUBMIT", true)}
                          className="border border-[#8b1e24] px-2 py-1 text-[10px] uppercase text-[#8b1e24]"
                        >
                          Sim Fail
                        </button>
                      </>
                    )}
                    {so.status === "FAILED" && (
                      <button
                        type="button"
                        disabled={busyId === so.id}
                        onClick={() => void act(so.id, "RETRY", false)}
                        className="bg-[#a83823] px-2.5 py-1 text-[10px] font-semibold uppercase text-white"
                      >
                        Retry Submit
                      </button>
                    )}
                    {so.externalOrderId && so.status !== "DELIVERED" && (
                      <button
                        type="button"
                        disabled={busyId === so.id}
                        onClick={() => void act(so.id, "SYNC_TRACKING")}
                        className="border border-[#161311] px-2.5 py-1 text-[10px] font-semibold uppercase hover:bg-[#161311] hover:text-white"
                      >
                        Sync Tracking
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
