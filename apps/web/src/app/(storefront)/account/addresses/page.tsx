"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";

interface Addr {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  country: string;
  isDefaultShipping: boolean;
}

export default function AccountAddressesPage() {
  const [addresses, setAddresses] = useState<Addr[]>([]);
  const [label, setLabel] = useState("Home");
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("Nigeria");

  async function load() {
    const res = await fetch("/api/account/addresses");
    if (res.ok) {
      const data = (await res.json()) as { addresses: Addr[] };
      setAddresses(data.addresses);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function addAddress(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label, recipientName, phone, line1, city, state, country, isDefaultShipping: addresses.length === 0 }),
    });
    if (res.ok) {
      setLine1("");
      setCity("");
      setState("");
      await load();
    }
  }

  async function remove(id: string) {
    await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-14">
      <Link href="/account" className="text-xs uppercase tracking-[0.12em] text-[#635a52] hover:text-[#161311]">
        ← Back to Account
      </Link>
      <h1 className="mt-4 font-serif text-4xl font-medium">Saved Addresses</h1>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="space-y-4">
          {addresses.length === 0 ? (
            <p className="border border-[#d6cec2] bg-white p-6 text-xs text-[#635a52]">No saved addresses yet.</p>
          ) : (
            addresses.map((a) => (
              <div key={a.id} className="border border-[#d6cec2] bg-white p-5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold uppercase tracking-[0.12em] text-[#a83823]">{a.label}</span>
                  <button type="button" onClick={() => void remove(a.id)} aria-label="Delete address" className="text-[#635a52] hover:text-[#8b1e24]">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2 font-semibold">{a.recipientName}</p>
                <p>{a.line1}</p>
                <p>{a.city}, {a.state}, {a.country}</p>
                <p className="mt-1 font-mono text-[#635a52]">{a.phone}</p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={addAddress} className="space-y-3 border border-[#d6cec2] bg-white p-6 h-fit">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Add Address</h2>
          <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (Home, Office)" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <input required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient Name" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <input required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Street Address" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="border border-[#b5aa9a] px-3 py-2 text-sm" />
            <input required value={state} onChange={(e) => setState(e.target.value)} placeholder="State" className="border border-[#b5aa9a] px-3 py-2 text-sm" />
          </div>
          <input required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <button type="submit" className="w-full bg-[#161311] py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823]">
            Save Address
          </button>
        </form>
      </div>
    </div>
  );
}
