import React from "react";
import Link from "next/link";
import { db } from "@tramea/database";
import { addMoney, formatMoney, ORDER_STATUS_LABELS } from "@tramea/shared";
import { MiterPanelPattern } from "@tramea/ui";
import { AdminCharts } from "@/components/admin-charts";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [
    orders,
    pendingSupOrders,
    failedSupOrders,
    outOfStockVariants,
    failedJobs,
    recentJobs,
    categories,
    topProducts,
  ] = await Promise.all([
    db.order.findMany({ orderBy: { createdAt: "desc" }, include: { items: true } }),
    db.supplierOrder.count({ where: { status: { in: ["AWAITING_APPROVAL", "APPROVED"] } } }),
    db.supplierOrder.count({ where: { status: "FAILED" } }),
    db.productVariant.count({ where: { availabilityStatus: "OUT_OF_STOCK" } }),
    db.syncJob.count({ where: { status: "FAILED" } }),
    db.syncJob.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    db.category.findMany({
      include: { products: { select: { basePrice: true, status: true } } },
    }),
    db.orderItem.groupBy({
      by: ["productTitle"],
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);

  let totalRevenue = "0.00";
  let totalProfit = "0.00";
  const paidOrders = orders.filter((o) => o.paymentStatus === "SUCCESS");
  for (const o of paidOrders) {
    totalRevenue = addMoney(totalRevenue, o.totalAmount.toString());
    totalProfit = addMoney(totalProfit, o.estimatedGrossProfit.toString());
  }
  const aov = paidOrders.length > 0 ? (Number(totalRevenue) / paidOrders.length).toFixed(2) : "0.00";

  const orderTrend = orders
    .slice(0, 8)
    .reverse()
    .map((o) => ({
      label: o.orderNumber,
      revenue: Number(o.totalAmount.toString()),
      profit: Number(o.estimatedGrossProfit.toString()),
    }));

  const categoryRevenue = categories.map((c) => ({
    name: c.name.replace(" & ", "/"),
    units: c.products.filter((p) => p.status === "ACTIVE").length,
    revenue: c.products.reduce((s, p) => s + Number(p.basePrice.toString()), 0),
  }));

  const kpis = [
    { label: "Total Revenue", value: formatMoney(totalRevenue, "USD"), sub: `${paidOrders.length} verified orders`, tone: "dark" },
    { label: "Avg Order Value", value: formatMoney(aov, "USD"), sub: "Across paid checkouts", tone: "light" },
    { label: "Est. Gross Profit", value: formatMoney(totalProfit, "USD"), sub: "After supplier & fee est.", tone: "moss" },
    { label: "Pending Fulfilment", value: String(pendingSupOrders), sub: "Awaiting approval / submit", tone: "light" },
    { label: "Supplier Failures", value: String(failedSupOrders), sub: "Require retry / triage", tone: failedSupOrders > 0 ? "error" : "light" },
    { label: "Out-of-Stock SKUs", value: String(outOfStockVariants), sub: "Enforced on storefront", tone: outOfStockVariants > 0 ? "warn" : "light" },
  ];

  return (
    <div className="space-y-8">
      {/* Geometric Ops Header */}
      <div className="relative overflow-hidden border border-[#2e2925] bg-[#161311] p-7 text-[#f7f4ef]">
        <MiterPanelPattern className="pointer-events-none absolute inset-y-0 right-0 h-full w-80 opacity-90" />
        <div className="relative max-w-2xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#b6935b]">
            Operations Telemetry · Demo Environment
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            TRAMÉA Storefront &amp; Miterline Overview
          </h1>
          <p className="mt-2 text-xs text-[#b7afa6]">
            All figures reflect live PostgreSQL records. Supplier orders require explicit administrator approval before dispatch and never execute live purchases in demo mode.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/admin/supplier-orders" className="bg-[#a83823] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#8c2d1b]">
              Review Supplier Queue ({pendingSupOrders})
            </Link>
            <Link href="/admin/importer" className="border border-[#8e6e3f] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef] hover:bg-[#211d1a]">
              Import Mock Product
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={`border p-5 ${
              k.tone === "dark"
                ? "border-[#161311] bg-[#161311] text-[#f7f4ef]"
                : k.tone === "error"
                ? "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
                : k.tone === "warn"
                ? "border-[#7c4f0b] bg-[#f5ebdc] text-[#7c4f0b]"
                : k.tone === "moss"
                ? "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
                : "border-[#d6cec2] bg-white text-[#161311]"
            }`}
          >
            <p className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${k.tone === "dark" ? "text-[#b6935b]" : "opacity-80"}`}>
              {k.label}
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{k.value}</p>
            <p className="mt-1 text-[11px] opacity-75">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <AdminCharts categoryRevenue={categoryRevenue} orderTrend={orderTrend} />

      {/* Tables Row */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="border border-[#d6cec2] bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[#d6cec2] px-5 py-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">Recent Orders</h2>
            <Link href="/admin/orders" className="text-[11px] font-semibold text-[#a83823] hover:underline">
              View All →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
                <tr>
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5">Client</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d6cec2]">
                {orders.slice(0, 6).map((o) => (
                  <tr key={o.id} className="hover:bg-[#f7f4ef]">
                    <td className="px-4 py-3 font-mono font-semibold">
                      <Link href={`/admin/orders/${o.id}`} className="text-[#a83823] hover:underline">
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{o.customerName}</td>
                    <td className="px-4 py-3">
                      <span className="bg-[#ede8df] px-2 py-0.5 text-[10px] font-semibold uppercase">
                        {ORDER_STATUS_LABELS[o.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatMoney(o.totalAmount.toString(), o.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6 xl:col-span-5">
          <div className="border border-[#d6cec2] bg-white p-5">
            <h2 className="border-b border-[#d6cec2] pb-3 text-xs font-semibold uppercase tracking-[0.14em]">
              Bestselling Products
            </h2>
            <ul className="mt-3 divide-y divide-[#d6cec2] text-xs">
              {topProducts.map((tp) => (
                <li key={tp.productTitle} className="flex items-center justify-between py-2.5">
                  <span className="font-medium truncate pr-2">{tp.productTitle}</span>
                  <span className="font-mono text-[#635a52]">{tp._sum.quantity ?? 0} sold</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-[#d6cec2] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[#d6cec2] pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">Sync Health</h2>
              <span className={`font-mono text-[10px] font-semibold ${failedJobs > 0 ? "text-[#8b1e24]" : "text-[#2b241d]"}`}>
                {failedJobs} FAILED
              </span>
            </div>
            <ul className="mt-3 space-y-2 text-xs">
              {recentJobs.map((j) => (
                <li key={j.id} className="flex items-center justify-between font-mono">
                  <span className="text-[#3f3833]">{j.queueName}</span>
                  <span className={`px-2 py-0.5 text-[10px] font-semibold ${j.status === "FAILED" ? "bg-[#f3e3e4] text-[#8b1e24]" : "bg-[#efeae1] text-[#2b241d]"}`}>
                    {j.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
