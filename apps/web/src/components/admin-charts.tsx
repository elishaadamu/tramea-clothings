"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function AdminCharts({
  categoryRevenue,
  orderTrend,
}: {
  categoryRevenue: Array<{ name: string; revenue: number; units: number }>;
  orderTrend: Array<{ label: string; revenue: number; profit: number }>;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="border border-[#d6cec2] bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#d6cec2] pb-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">
            Revenue vs Estimated Gross Profit
          </h2>
          <span className="font-mono text-[10px] text-[#7c4f0b]">DEMO DATA</span>
        </div>
        <div className="mt-5 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={orderTrend}>
              <CartesianGrid stroke="#ede8df" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#635a52" }} axisLine={{ stroke: "#d6cec2" }} />
              <YAxis tick={{ fontSize: 11, fill: "#635a52" }} axisLine={{ stroke: "#d6cec2" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#161311",
                  border: "1px solid #8e6e3f",
                  color: "#f7f4ef",
                  fontSize: "11px",
                  borderRadius: "0px",
                }}
              />
              <Bar dataKey="revenue" name="Revenue ($)" fill="#161311" />
              <Bar dataKey="profit" name="Est. Profit ($)" fill="#a83823" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="border border-[#d6cec2] bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#d6cec2] pb-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">
            Catalog Value by Pillar
          </h2>
          <span className="font-mono text-[10px] text-[#635a52]">LIVE DB</span>
        </div>
        <div className="mt-5 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryRevenue} layout="vertical">
              <CartesianGrid stroke="#ede8df" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: "#635a52" }} axisLine={{ stroke: "#d6cec2" }} />
              <YAxis
                type="category"
                dataKey="name"
                width={130}
                tick={{ fontSize: 11, fill: "#161311" }}
                axisLine={{ stroke: "#d6cec2" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#161311",
                  border: "1px solid #8e6e3f",
                  color: "#f7f4ef",
                  fontSize: "11px",
                  borderRadius: "0px",
                }}
              />
              <Bar dataKey="units" name="Active Products" fill="#8e6e3f" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
