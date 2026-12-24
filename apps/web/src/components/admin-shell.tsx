"use client";

import React, { useEffect, useRef, useState } from "react";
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
  Image as ImageIcon,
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
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Store,
  Truck,
  Users,
  X,
} from "lucide-react";
import { formatMoney } from "@tramea/shared";
import { Skeleton } from "./skeleton";
import { MiterlineIcon } from "@tramea/ui";

interface AdminSearchResponse {
  query: string;
  products: Array<{
    id: string;
    title: string;
    sku: string;
    slug: string;
    status: string;
    basePrice: string;
    currency: string;
    categoryName: string;
    imageUrl: string | null;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    status: string;
    totalAmount: string;
    currency: string;
  }>;
  customers: Array<{
    id: string;
    name: string;
    email: string;
    orderCount: number;
  }>;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    productCount: number;
  }>;
  supplierOrders: Array<{
    id: string;
    supplierOrderNumber: string;
    status: string;
    orderId: string;
  }>;
}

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
      { href: "/admin/hero", label: "Hero Banner", icon: ImageIcon },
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
  const [adminQuery, setAdminQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchData, setSearchData] = useState<AdminSearchResponse | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    const trimmed = adminQuery.trim();
    if (!trimmed) {
      setSearchData(null);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    setSearchLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as AdminSearchResponse;
        setSearchData(data);
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          setSearchData(null);
        }
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [adminQuery]);

  const totalMatches = searchData
    ? searchData.products.length +
      searchData.orders.length +
      searchData.customers.length +
      searchData.categories.length +
      searchData.supplierOrders.length
    : 0;

  function closeSearch() {
    setSearchFocused(false);
    setAdminQuery("");
    setSearchData(null);
  }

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
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="border border-[#d6cec2] p-1.5 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div ref={searchBoxRef} className="relative w-full max-w-md">
              <div className="flex items-center border border-[#b5aa9a] bg-white px-3 py-1.5">
                <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#635a52]" />
                <input
                  type="search"
                  value={adminQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setAdminQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setSearchFocused(false);
                  }}
                  placeholder="Live search products, orders, SKUs, customers..."
                  aria-label="Admin live search"
                  className="w-full bg-transparent text-xs text-[#161311] placeholder:text-[#635a52] focus:outline-none"
                />
                {adminQuery && (
                  <button
                    type="button"
                    aria-label="Clear admin search"
                    onClick={closeSearch}
                    className="ml-1.5 text-[#635a52] hover:text-[#161311]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {searchFocused && adminQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[70vh] overflow-y-auto border border-[#161311] bg-[#fbf9f6] text-xs">
                  {searchLoading && !searchData ? (
                    <div className="space-y-2 p-3" aria-label="Loading search results">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="flex items-center gap-2.5">
                          <Skeleton className="h-8 w-7 shrink-0" />
                          <div className="flex-1 space-y-1.5">
                            <Skeleton className="h-3 w-2/3" />
                            <Skeleton className="h-2.5 w-1/3" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : totalMatches === 0 ? (
                    <p className="px-4 py-3 text-[#635a52]">
                      No matches for &ldquo;{adminQuery.trim()}&rdquo;.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#d6cec2]">
                      {searchData!.products.length > 0 && (
                        <div>
                          <p className="bg-[#ede8df] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                            Products
                          </p>
                          <ul className="divide-y divide-[#ede8df]">
                            {searchData!.products.map((p) => (
                              <li key={p.id}>
                                <Link
                                  href={`/admin/products?q=${encodeURIComponent(p.sku)}`}
                                  onClick={closeSearch}
                                  className="flex items-center gap-2.5 px-3 py-2 hover:bg-[#ede8df]"
                                >
                                  {p.imageUrl ? (
                                    <img
                                      src={p.imageUrl}
                                      alt=""
                                      referrerPolicy="no-referrer"
                                      className="h-8 w-7 shrink-0 border border-[#d6cec2] bg-white object-contain"
                                    />
                                  ) : (
                                    <div className="h-8 w-7 shrink-0 border border-[#d6cec2] bg-[#ede8df]" />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">{p.title}</p>
                                    <p className="font-mono text-[10px] text-[#635a52]">
                                      {p.sku} · {p.categoryName} · {p.status}
                                    </p>
                                  </div>
                                  <span className="shrink-0 font-mono text-[11px] font-semibold">
                                    {formatMoney(p.basePrice, p.currency)}
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {searchData!.orders.length > 0 && (
                        <div>
                          <p className="bg-[#ede8df] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                            Orders
                          </p>
                          <ul className="divide-y divide-[#ede8df]">
                            {searchData!.orders.map((o) => (
                              <li key={o.id}>
                                <Link
                                  href={`/admin/orders/${o.id}`}
                                  onClick={closeSearch}
                                  className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#ede8df]"
                                >
                                  <div className="min-w-0">
                                    <p className="font-mono font-semibold text-[#a83823]">
                                      {o.orderNumber}
                                    </p>
                                    <p className="truncate text-[10px] text-[#635a52]">
                                      {o.customerName} ({o.customerEmail})
                                    </p>
                                  </div>
                                  <span className="shrink-0 font-mono text-[11px]">
                                    {formatMoney(o.totalAmount, o.currency)}
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {searchData!.customers.length > 0 && (
                        <div>
                          <p className="bg-[#ede8df] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                            Customers
                          </p>
                          <ul className="divide-y divide-[#ede8df]">
                            {searchData!.customers.map((c) => (
                              <li key={c.id}>
                                <Link
                                  href="/admin/customers"
                                  onClick={closeSearch}
                                  className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#ede8df]"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-medium">{c.name}</p>
                                    <p className="truncate font-mono text-[10px] text-[#635a52]">
                                      {c.email}
                                    </p>
                                  </div>
                                  <span className="shrink-0 font-mono text-[10px] text-[#635a52]">
                                    {c.orderCount} orders
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {searchData!.categories.length > 0 && (
                        <div>
                          <p className="bg-[#ede8df] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                            Categories
                          </p>
                          <ul className="divide-y divide-[#ede8df]">
                            {searchData!.categories.map((cat) => (
                              <li key={cat.id}>
                                <Link
                                  href="/admin/categories"
                                  onClick={closeSearch}
                                  className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#ede8df]"
                                >
                                  <span className="font-medium">{cat.name}</span>
                                  <span className="font-mono text-[10px] text-[#635a52]">
                                    {cat.productCount} products
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {searchData!.supplierOrders.length > 0 && (
                        <div>
                          <p className="bg-[#ede8df] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                            Supplier Orders
                          </p>
                          <ul className="divide-y divide-[#ede8df]">
                            {searchData!.supplierOrders.map((so) => (
                              <li key={so.id}>
                                <Link
                                  href="/admin/supplier-orders"
                                  onClick={closeSearch}
                                  className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#ede8df]"
                                >
                                  <span className="font-mono font-semibold">{so.supplierOrderNumber}</span>
                                  <span className="font-mono text-[10px] text-[#635a52]">{so.status}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium uppercase tracking-[0.12em]">
            <span className="bg-[#f5ebdc] px-3 py-1 text-[#7c4f0b]">
              DEMO / MOCK MODE
            </span>
            <span className="bg-[#ede8df] px-3 py-1 font-mono text-[#3f3833]">
              QUEUE: {queueMode === "BULLMQ" ? "REDIS/BULLMQ" : "INLINE DEMO"}
            </span>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
