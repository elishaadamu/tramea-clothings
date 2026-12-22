import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const [users, roles] = await Promise.all([
    db.user.findMany({ include: { userRoles: { include: { role: true } } }, orderBy: { createdAt: "asc" } }),
    db.role.findMany({ include: { _count: { select: { rolePermissions: true } } } }),
  ]);
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold tracking-tight">Admin Users, Roles &amp; Permissions</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {roles.map((r) => (
          <div key={r.id} className="border border-[#d6cec2] bg-white p-4">
            <p className="font-mono text-[11px] font-bold text-[#a83823]">{r.code}</p>
            <p className="mt-1 text-xs font-semibold">{r.name}</p>
            <p className="mt-2 font-mono text-[10px] text-[#635a52]">{r._count.rolePermissions} permissions</p>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Assigned Role</th></tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">{u.name}</td>
                <td className="px-4 py-3 font-mono">{u.email}</td>
                <td className="px-4 py-3 font-mono text-[11px]">{u.userRoles.map((ur) => ur.role.code).join(", ") || "CUSTOMER"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
