import React from "react";
import { requireAdminPage } from "@/lib/auth";
import { getQueueMode } from "@/lib/suppliers";
import { AdminShell } from "@/components/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdminPage("dashboard:view");
  return (
    <AdminShell
      userName={session.name}
      roles={session.roles}
      queueMode={getQueueMode()}
    >
      {children}
    </AdminShell>
  );
}
