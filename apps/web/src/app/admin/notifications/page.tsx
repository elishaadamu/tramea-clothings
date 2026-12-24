import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const notes = await db.notification.findMany({
    where: { templateKey: { not: "storefront-hero-config" } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Notifications &amp; Email Log</h1>
        <p className="text-xs text-[#635a52]">Sandbox-logged transactional emails and concierge inquiries.</p>
      </div>
      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Time</th></tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {notes.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-[#635a52]">No emails dispatched yet. Complete a sandbox checkout or trigger tracking sync to log branded email previews.</td></tr>
            ) : (
              notes.map((n) => (
                <tr key={n.id}>
                  <td className="px-4 py-3 font-mono text-[10px]">{n.channel}</td>
                  <td className="px-4 py-3 font-mono">{n.recipient}</td>
                  <td className="px-4 py-3 font-medium">{n.subject}</td>
                  <td className="px-4 py-3 font-mono text-[10px]">{n.status}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-[#635a52]">{new Date(n.createdAt).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
