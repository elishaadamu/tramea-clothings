import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const settings = await db.storeSettings.findFirst();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Store Settings</h1>
      {settings ? (
        <div className="grid gap-4 border border-[#d6cec2] bg-white p-6 text-xs sm:grid-cols-2">
          <div><p className="text-[#635a52] uppercase text-[10px]">Store Name</p><p className="mt-1 font-semibold">{settings.storeName}</p></div>
          <div><p className="text-[#635a52] uppercase text-[10px]">Support Email</p><p className="mt-1 font-mono">{settings.supportEmail}</p></div>
          <div><p className="text-[#635a52] uppercase text-[10px]">Default Currency</p><p className="mt-1 font-mono">{settings.defaultCurrency}</p></div>
          <div><p className="text-[#635a52] uppercase text-[10px]">Free Shipping Threshold</p><p className="mt-1 font-mono">${settings.freeShippingThreshold.toString()}</p></div>
          <div><p className="text-[#635a52] uppercase text-[10px]">Standard / Express Rates</p><p className="mt-1 font-mono">${settings.standardShippingRate.toString()} / ${settings.expressShippingRate.toString()}</p></div>
          <div><p className="text-[#635a52] uppercase text-[10px]">Tax Rate</p><p className="mt-1 font-mono">{settings.taxRatePercent.toString()}%</p></div>
          <div className="sm:col-span-2"><p className="text-[#635a52] uppercase text-[10px]">Announcement Banner</p><p className="mt-1">{settings.announcementText}</p></div>
          <div><p className="text-[#635a52] uppercase text-[10px]">Manual Supplier Approval</p><p className="mt-1 font-mono text-[#2f5d46] font-semibold">{settings.requireManualSupplierApproval ? "REQUIRED" : "AUTO"}</p></div>
          <div><p className="text-[#635a52] uppercase text-[10px]">Live Payments / Live Supplier Orders</p><p className="mt-1 font-mono text-[#7c4f0b] font-semibold">DISABLED (SANDBOX)</p></div>
        </div>
      ) : (
        <p className="text-xs text-[#635a52]">Store settings not seeded yet.</p>
      )}
    </div>
  );
}
