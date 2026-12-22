"use client";

import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";

interface SupRow {
  id: string;
  code: string;
  name: string;
  adapterKey: string;
  status: string;
  country: string;
  reliabilityScore: number;
  avgProcessingDays: number;
  isDemo: boolean;
  _count: { supplierProducts: number; supplierOrders: number };
}

export default function AdminSuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [country, setCountry] = useState("CN");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/suppliers");
    if (res.ok) {
      const d = (await res.json()) as { suppliers: SupRow[] };
      setSuppliers(d.suppliers);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name, adapterKey: "mock", country, isDemo: true }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) setMsg(d.error ?? "Failed to create supplier");
    else {
      setCode("");
      setName("");
      setShowForm(false);
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Suppliers &amp; Adapters</h1>
          <p className="text-xs text-[#635a52]">Multi-supplier registry powering Miterline sourcing.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 bg-[#161311] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#a83823]"
        >
          <Plus className="h-3.5 w-3.5" /> Add Supplier
        </button>
      </div>

      {msg && <div className="border border-[#8b1e24] bg-[#f3e3e4] px-4 py-2 text-xs text-[#8b1e24]">{msg}</div>}

      {showForm && (
        <form onSubmit={create} className="grid gap-3 border border-[#161311] bg-white p-5 sm:grid-cols-4">
          <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (SUP-DEMO-02)" className="border border-[#b5aa9a] px-3 py-2 font-mono text-xs" />
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Supplier Name" className="border border-[#b5aa9a] px-3 py-2 text-xs" />
          <input required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className="border border-[#b5aa9a] px-3 py-2 text-xs" />
          <button type="submit" className="bg-[#a83823] px-4 py-2 text-xs font-semibold uppercase text-white">Save (Demo)</button>
        </form>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {suppliers.map((s) => (
          <div key={s.id} className="border border-[#d6cec2] bg-white p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] text-[#635a52]">{s.code} · {s.adapterKey.toUpperCase()}</p>
                <h2 className="mt-1 text-lg font-bold">{s.name}</h2>
              </div>
              {s.isDemo ? (
                <span className="bg-[#f5ebdc] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#7c4f0b]">MOCK / DEMO</span>
              ) : (
                <span className="bg-[#ede8df] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#3f3833]">{s.status}</span>
              )}
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#d6cec2] pt-4 text-xs">
              <div>
                <p className="text-[10px] uppercase text-[#635a52]">Listings</p>
                <p className="font-mono text-base font-semibold">{s._count.supplierProducts}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#635a52]">Orders</p>
                <p className="font-mono text-base font-semibold">{s._count.supplierOrders}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#635a52]">Reliability</p>
                <p className="font-mono text-base font-semibold">{s.reliabilityScore}%</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-[#635a52]">Country: {s.country} · Avg Processing: {s.avgProcessingDays}d</p>
          </div>
        ))}
      </div>
    </div>
  );
}
