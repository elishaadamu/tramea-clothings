import React from "react";
import { db } from "@tramea/database";
import { TriggerSyncButton } from "@/components/trigger-sync-button";

export const dynamic = "force-dynamic";

export default async function AdminJobsPage() {
  const jobs = await db.syncJob.findMany({ orderBy: { createdAt: "desc" }, take: 50 });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Background Sync Jobs</h1>
          <p className="text-xs text-[#635a52]">
            All 8 Miterline queues run on Redis/BullMQ in production and explicit INLINE_DEMO locally when Redis is absent.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <TriggerSyncButton queueName="inventory-sync" label="Sync Inventory" />
          <TriggerSyncButton queueName="price-sync" label="Sync Pricing" />
        </div>
      </div>

      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">Queue</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Attempts</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3">Result / Error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {jobs.map((j) => (
              <tr key={j.id}>
                <td className="px-4 py-3 font-mono font-semibold">{j.queueName}</td>
                <td className="px-4 py-3 font-mono text-[10px]">{j.executionMode}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 text-[10px] font-semibold ${j.status === "FAILED" ? "bg-[#f3e3e4] text-[#8b1e24]" : j.status === "COMPLETED" ? "bg-[#efeae1] text-[#2b241d]" : "bg-[#f5ebdc] text-[#7c4f0b]"}`}>
                    {j.status}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono">{j.attempts}/{j.maxAttempts}</td>
                <td className="px-4 py-3 font-mono text-[10px] text-[#635a52]">{new Date(j.createdAt).toLocaleString()}</td>
                <td className="max-w-xs truncate px-4 py-3 font-mono text-[10px]">
                  {j.errorMessage ?? (j.result ? JSON.stringify(j.result) : "—")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
