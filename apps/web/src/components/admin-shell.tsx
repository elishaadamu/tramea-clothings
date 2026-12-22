"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  CreditCard,
  Download,
  FileText,
  FolderTree,
  GitCompare,
  Layers,
  LayoutDashboard,
  Link2,
  Menu,
  PackageCheck,
  Percent,
  Plug,
  Receipt,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Store,
  Truck,
  Users,
  X,
} from "lucide-react";
import { MiterlineIcon } from "@tramea/ui";

const NAV_GROUPS = [
  {
    title: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    title: "Store Catalog",
    items: [
      { href: "/admin/products", label: "Products", icon: ShoppingBag },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/variants", label: "Variants & SKUs", icon: Layers },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
      { href: "/admin/discounts", label: "Discounts", icon: Percent },
    ],
  },
  {
    title: "Miterline Engine",
    items: [
      { href: "/admin/importer", label: "Product Importer", icon: Download },
      { href: "/admin/suppliers", label: "Suppliers", icon: Store },
      { href: "/admin/mapping", label: "Variant Mapping", icon: GitCompare },
      { href: "/admin/pricing", label: "Pricing Rules", icon: Receipt },
      { href: "/admin/supplier-orders", label: "Supplier Orders", icon: PackageCheck },
      { href: "/admin/tracking", label: "Shipment Tracking", icon: Truck },
      { href: "/admin/jobs", label: "Sync Jobs", icon: RefreshCw },
    ],
  },
  {
    title: "Commerce & Finance",
    items: [
      { href: "/admin/orders", label: "Orders", icon: Activity },
      { href: "/admin/customers", label: "Customers", icon: Users },
      { href: "/admin/payments", label: "Payments", icon: CreditCard },
      { href: "/admin/refunds", label: "Refunds", icon: RotateCcw },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin/notifications", label: "Notifications", icon: Bell },
      { href: "/admin/integrations", label: "Integrations", icon: Plug },
      { href: "/admin/users", label: "Users & RBAC", icon: Shield },
      { href: "/admin/audit-logs", label: "Audit Logs", icon: FileText },
      { href: "/admin/settings", label: "Store Settings", icon: Settings },
    ],
  },
];

export function AdminShell({
  userName,
  roles,
  queueMode,
  children,
}: {
  userName: string;
  roles: string[];
  queueMode: "BULLMQ" | "INLINE_DEMO";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const railContent = (
    <div className="flex h-full flex-col bg-[#161311] text-[#f7f4ef]">
      <div className="flex items-center justify-between border-b border-[#2e2925] px-5 py-5">
        <Link href="/admin" className="flex items-center gap-2.5">
          <MiterlineIcon className="h-8 w-8 shrink-0" />
          <div>
            <p className="text-sm font-bold tracking-[0.2em]">MITERLINE</p>
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#b6935b]">
              TRAMÉA OPS
            </p>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8e6e3f]">
              {group.title}
            </p>
            <ul className="mt-2 space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-2.5 border-l-2 px-3 py-2 text-xs font-medium transition ${
                        active
                          ? "border-[#a83823] bg-[#211d1a] text-[#f7f4ef]"
                          : "border-transparent text-[#b7afa6] hover:bg-[#211d1a] hover:text-[#f7f4ef]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#2e2925] p-4 text-[11px]">
        <p className="font-semibold text-[#f7f4ef]">{userName}</p>
        <p className="mt-0.5 font-mono text-[10px] text-[#8e6e3f]">{roles.join(", ")}</p>
        <Link
          href="/"
          className="mt-3 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-[#b7afa6] hover:text-white"
        >
          <Link2 className="h-3 w-3" /> View Storefront
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f7f4ef] text-[#161311]">
      {/* Desktop Rail */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-[#2e2925] lg:block">
        {railContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{railContent}</div>
          <button
            type="button"
            aria-label="Dismiss sidebar"
            className="flex-1 bg-[#161311]/55"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#d6cec2] bg-[#f7f4ef] px-5 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="border border-[#d6cec2] p-1.5 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
              Miterline Operations Console
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em]">
            <span className="clip-facet-badge bg-[#f5ebdc] px-3 py-1 text-[#7c4f0b]">
              DEMO / MOCK MODE
            </span>
            <span className="clip-facet-badge bg-[#ede8df] px-3 py-1 font-mono text-[#3f3833]">
              QUEUE: {queueMode === "BULLMQ" ? "REDIS/BULLMQ" : "INLINE DEMO"}
            </span>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
