import React from "react";
import { db } from "@tramea/database";
import { AdminCharts } from "@/components/admin-charts";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const [orders, categories] = await Promise.all([
    db.order.findMany({ orderBy: { createdAt: "asc" } }),
    db.category.findMany({ include: { products: true } }),
  ]);

  const orderTrend = orders.map((o) => ({
    label: o.orderNumber,
    revenue: Number(o.totalAmount.toString()),
    profit: Number(o.estimatedGrossProfit.toString()),
  }));

  const categoryRevenue = categories.map((c) => ({
    name: c.name.replace(" & ", "/"),
    units: c.products.filter((p) => p.status === "ACTIVE").length,
    revenue: c.products.reduce((s, p) => s + Number(p.basePrice.toString()), 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
        <p className="text-xs text-[#635a52]">Live PostgreSQL sales &amp; catalog mix (labeled DEMO where seeded).</p>
      </div>
      <AdminCharts categoryRevenue={categoryRevenue} orderTrend={orderTrend} />
    </div>
  );
}
