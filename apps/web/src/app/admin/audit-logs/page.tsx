import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Audit Logs</h1>
      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">After (Redacted)</th></tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-mono text-[10px] text-[#635a52]">{new Date(l.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3 font-mono text-[11px]">{l.actorEmail}</td>
                <td className="px-4 py-3 font-mono font-semibold text-[#a83823]">{l.action}</td>
                <td className="px-4 py-3 font-mono text-[11px]">{l.entityType}</td>
                <td className="max-w-xs truncate px-4 py-3 font-mono text-[10px]">{l.after ? JSON.stringify(l.after) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
