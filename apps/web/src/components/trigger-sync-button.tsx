"use client";

import React, { useState } from "react";
import { RefreshCw } from "lucide-react";

export function TriggerSyncButton({
  queueName,
  label,
}: {
  queueName: "inventory-sync" | "price-sync" | "product-update" | "order-status-sync";
  label: string;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/jobs/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueName }),
      });
      const d = (await res.json()) as { mode?: string; syncJob?: { status: string }; error?: string };
      if (!res.ok) setMsg(d.error ?? "Sync failed");
      else setMsg(`${queueName}: ${d.syncJob?.status} (${d.mode}) — refresh to inspect updated rows.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className="inline-flex items-center gap-2 bg-[#161311] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#a83823] disabled:opacity-60"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
        {busy ? "Running..." : label}
      </button>
      {msg && <span className="text-xs text-[#2f5d46]">{msg}</span>}
    </div>
  );
}
