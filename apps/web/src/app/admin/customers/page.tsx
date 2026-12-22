import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const users = await db.user.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      userRoles: { include: { role: true } },
      _count: { select: { orders: true, addresses: true } },
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[660px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">{u.name}</td>
                <td className="px-4 py-3 font-mono text-[11px]">{u.email}</td>
                <td className="px-4 py-3 font-mono text-[10px]">{u.userRoles.map((r) => r.role.code).join(", ") || "CUSTOMER"}</td>
                <td className="px-4 py-3 text-right font-mono">{u._count.orders}</td>
                <td className="px-4 py-3 font-mono text-[10px] text-[#635a52]">{new Date(u.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
