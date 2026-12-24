"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Pencil, Trash2 } from "lucide-react";
import { SUPPORTED_COUNTRIES } from "@tramea/shared";

interface Addr {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string | null;
  country: string;
  isDefaultShipping: boolean;
}

export default function AccountAddressesPage() {
  const [addresses, setAddresses] = useState<Addr[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState("Home");
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [countrySelect, setCountrySelect] = useState("Nigeria");
  const [customCountry, setCustomCountry] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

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

  function resetForm() {
    setEditingId(null);
    setLabel("Home");
    setRecipientName("");
    setPhone("");
    setLine1("");
    setLine2("");
    setCity("");
    setState("");
    setPostalCode("");
    setCountrySelect("Nigeria");
    setCustomCountry("");
    setIsDefault(false);
  }

  function startEdit(a: Addr) {
    setEditingId(a.id);
    setLabel(a.label);
    setRecipientName(a.recipientName);
    setPhone(a.phone);
    setLine1(a.line1);
    setLine2(a.line2 ?? "");
    setCity(a.city);
    setState(a.state);
    setPostalCode(a.postalCode ?? "");
    const known = SUPPORTED_COUNTRIES.find(
      (c) => c.name.toLowerCase() === a.country.trim().toLowerCase()
    );
    if (known) {
      setCountrySelect(known.name);
      setCustomCountry("");
    } else {
      setCountrySelect("OTHER");
      setCustomCountry(a.country);
    }
    setIsDefault(a.isDefaultShipping);
  }

  async function saveAddress(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const country = countrySelect === "OTHER" ? customCountry.trim() : countrySelect;
    if (!country) {
      setMsg({ kind: "err", text: "Please select or enter a country." });
      return;
    }

    const res = await fetch("/api/account/addresses", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(editingId ? { id: editingId } : {}),
        label,
        recipientName,
        phone,
        line1,
        line2: line2 || null,
        city,
        state,
        postalCode: postalCode || null,
        country,
        isDefaultShipping: editingId ? isDefault : isDefault || addresses.length === 0,
      }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      setMsg({ kind: "err", text: d.error ?? "Could not save address." });
      return;
    }
    setMsg({ kind: "ok", text: editingId ? "Address updated." : "Address saved." });
    resetForm();
    await load();
  }

  async function setAsDefault(id: string) {
    const res = await fetch("/api/account/addresses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isDefaultShipping: true }),
    });
    if (res.ok) {
      setMsg({ kind: "ok", text: "Default shipping address updated." });
      await load();
    }
  }

  async function remove(id: string) {
    await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (editingId === id) resetForm();
    await load();
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-14">
      <Link href="/account" className="text-xs uppercase tracking-[0.12em] text-[#635a52] hover:text-[#161311]">
        ← Back to Account
      </Link>
      <h1 className="mt-4 font-serif text-4xl font-medium">Saved Addresses</h1>
      <p className="mt-2 text-xs text-[#635a52]">
        Save as many delivery addresses and countries as you need — they auto-fill during checkout.
      </p>

      {msg && (
        <div
          className={`mt-5 border px-4 py-2.5 text-xs ${
            msg.kind === "err"
              ? "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
              : "border-[#2f5d46] bg-[#e5ece7] text-[#2f5d46]"
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="space-y-4">
          {addresses.length === 0 ? (
            <p className="border border-[#d6cec2] bg-white p-6 text-xs text-[#635a52]">
              No saved addresses yet. Add one here or check out while signed in to save it automatically.
            </p>
          ) : (
            addresses.map((a) => (
              <div key={a.id} className="border border-[#d6cec2] bg-white p-5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold uppercase tracking-[0.12em] text-[#a83823]">
                      {a.label}
                    </span>
                    {a.isDefaultShipping && (
                      <span className="inline-flex items-center gap-1 bg-[#161311] px-1.5 py-0.5 text-[9px] uppercase text-[#f7f4ef]">
                        <Check className="h-2.5 w-2.5" /> Default
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => startEdit(a)} aria-label="Edit address" className="text-[#635a52] hover:text-[#161311]">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => void remove(a.id)} aria-label="Delete address" className="text-[#635a52] hover:text-[#8b1e24]">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 font-semibold">{a.recipientName}</p>
                <p>{a.line1}{a.line2 ? `, ${a.line2}` : ""}</p>
                <p>
                  {a.city}, {a.state}
                  {a.postalCode ? ` ${a.postalCode}` : ""}, {a.country}
                </p>
                <p className="mt-1 font-mono text-[#635a52]">{a.phone}</p>
                {!a.isDefaultShipping && (
                  <button
                    type="button"
                    onClick={() => void setAsDefault(a.id)}
                    className="mt-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6e542e] underline hover:text-[#a83823]"
                  >
                    Set as Default
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <form onSubmit={saveAddress} className="h-fit space-y-3 border border-[#d6cec2] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6e542e]">
              {editingId ? "Edit Address" : "Add New Address"}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-[11px] text-[#635a52] underline">
                Cancel
              </button>
            )}
          </div>
          <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (Home, Office, Family...)" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <input required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient Name" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <input required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Street Address" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <input value={line2} onChange={(e) => setLine2(e.target.value)} placeholder="Apartment / Suite (Optional)" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="border border-[#b5aa9a] px-3 py-2 text-sm" />
            <input required value={state} onChange={(e) => setState(e.target.value)} placeholder="State / Region" className="border border-[#b5aa9a] px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} placeholder="Postal Code" className="border border-[#b5aa9a] px-3 py-2 text-sm" />
            <select value={countrySelect} onChange={(e) => setCountrySelect(e.target.value)} className="border border-[#b5aa9a] bg-white px-3 py-2 text-sm">
              {SUPPORTED_COUNTRIES.map((c) => (
                <option key={c.code} value={c.name}>
                  {c.name}
                </option>
              ))}
              <option value="OTHER">Other Country</option>
            </select>
          </div>
          {countrySelect === "OTHER" && (
            <input required value={customCountry} onChange={(e) => setCustomCountry(e.target.value)} placeholder="Enter country name" className="w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#3f3833]">
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
            Set as default shipping address
          </label>
          <button type="submit" className="w-full bg-[#161311] py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823]">
            {editingId ? "Update Address" : "Save Address"}
          </button>
        </form>
      </div>
    </div>
  );
}
