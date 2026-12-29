"use client";

import React, { useEffect, useState } from "react";

interface SettingsData {
  storeName: string;
  supportEmail: string;
  defaultCurrency: "USD" | "NGN" | "GBP" | "EUR";
  freeShippingThreshold: string;
  standardShippingRate: string;
  expressShippingRate: string;
  taxRatePercent: string;
  announcementText: string;
  requireManualSupplierApproval: boolean;
  demoModeBannerEnabled: boolean;
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState<SettingsData | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    void fetch("/api/admin/settings").then(async (r) => {
      if (!r.ok) {
        setMsg({ kind: "err", text: "Unable to load store settings (requires settings:manage permission)." });
        return;
      }
      const d = (await r.json()) as { settings?: Record<string, unknown> | null };
      if (!d.settings) return;
      const s = d.settings;
      setForm({
        storeName: String(s.storeName ?? "TRAMÉA"),
        supportEmail: String(s.supportEmail ?? "shop.trameaclothings@gmail.com"),
        defaultCurrency: (String(s.defaultCurrency ?? "USD") as SettingsData["defaultCurrency"]),
        freeShippingThreshold: String(s.freeShippingThreshold ?? "180.00"),
        standardShippingRate: String(s.standardShippingRate ?? "12.00"),
        expressShippingRate: String(s.expressShippingRate ?? "28.00"),
        taxRatePercent: String(s.taxRatePercent ?? "7.50"),
        announcementText: String(s.announcementText ?? ""),
        requireManualSupplierApproval: Boolean(s.requireManualSupplierApproval ?? true),
        demoModeBannerEnabled: Boolean(s.demoModeBannerEnabled ?? false),
      });
    });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) setMsg({ kind: "err", text: d.error ?? "Failed to save store settings" });
      else setMsg({ kind: "ok", text: "Store settings saved and live on the storefront." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Store Settings</h1>
        <p className="text-xs text-[#635a52]">
          Update your announcement banner, shipping thresholds, rates, tax rate, and store identity dynamically.
        </p>
      </div>

      {msg && (
        <div
          className={`border px-4 py-2.5 text-xs ${
            msg.kind === "err"
              ? "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
              : "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
          }`}
        >
          {msg.text}
        </div>
      )}

      {!form ? (
        <p className="text-xs text-[#635a52]">Loading settings...</p>
      ) : (
        <form onSubmit={save} className="grid gap-4 border border-[#d6cec2] bg-white p-6 text-xs sm:grid-cols-2">
          <div>
            <label className="text-[10px] font-semibold uppercase text-[#635a52]">Store Name</label>
            <input required value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-[#635a52]">Support Email</label>
            <input required type="email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-[#635a52]">Default Currency</label>
            <select value={form.defaultCurrency} onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value as SettingsData["defaultCurrency"] })} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm">
              <option value="USD">USD</option>
              <option value="NGN">NGN</option>
              <option value="GBP">GBP</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-[#635a52]">Free Shipping Threshold</label>
            <input required value={form.freeShippingThreshold} onChange={(e) => setForm({ ...form, freeShippingThreshold: e.target.value })} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-[#635a52]">Standard Shipping Rate</label>
            <input required value={form.standardShippingRate} onChange={(e) => setForm({ ...form, standardShippingRate: e.target.value })} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-[#635a52]">Express Shipping Rate</label>
            <input required value={form.expressShippingRate} onChange={(e) => setForm({ ...form, expressShippingRate: e.target.value })} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-[#635a52]">Tax Rate (%)</label>
            <input required value={form.taxRatePercent} onChange={(e) => setForm({ ...form, taxRatePercent: e.target.value })} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[10px] font-semibold uppercase text-[#635a52]">Storefront Announcement Banner</label>
            <input required value={form.announcementText} onChange={(e) => setForm({ ...form, announcementText: e.target.value })} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={form.requireManualSupplierApproval} onChange={(e) => setForm({ ...form, requireManualSupplierApproval: e.target.checked })} />
            Require manual admin approval before supplier orders
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={form.demoModeBannerEnabled} onChange={(e) => setForm({ ...form, demoModeBannerEnabled: e.target.checked })} />
            Show demo mode banner
          </label>
          <div className="sm:col-span-2 pt-2">
            <button type="submit" disabled={saving} className="bg-[#a83823] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white disabled:opacity-60">
              {saving ? "Saving..." : "Save Store Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
