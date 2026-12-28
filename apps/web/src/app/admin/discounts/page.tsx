"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Pencil, Plus, Trash2, X } from "lucide-react";
import { Skeleton } from "@/components/skeleton";

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface CouponRow {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minOrderAmount: string;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  categorySlug?: string | null;
  categoryName?: string | null;
}

const EMPTY_FORM = {
  code: "",
  description: "",
  categorySlug: "",
  discountType: "PERCENTAGE" as "PERCENTAGE" | "FIXED",
  discountValue: "10",
  minOrderAmount: "0.00",
  usageLimit: "",
  expiresAt: "",
  isActive: true,
};

export default function AdminDiscountsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [openForm, setOpenForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function load() {
    try {
      const res = await fetch("/api/admin/coupons", { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as { coupons: CouponRow[]; categories?: CategoryOption[] };
        setCoupons(d.coupons);
        if (Array.isArray(d.categories)) {
          setCategories(d.categories);
        }
      } else {
        setMsg({ kind: "err", text: "Unable to load discount codes." });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setOpenForm(true);
  }

  function startEdit(c: CouponRow) {
    setEditingId(c.id);
    setForm({
      code: c.code,
      description: c.description ?? "",
      categorySlug: c.categorySlug ?? "",
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderAmount: c.minOrderAmount,
      usageLimit: c.usageLimit ? String(c.usageLimit) : "",
      expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : "",
      isActive: c.isActive,
    });
    setOpenForm(true);
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        categorySlug: form.categorySlug.trim() || null,
        discountType: form.discountType,
        discountValue: form.discountValue.trim(),
        minOrderAmount: form.minOrderAmount.trim() || "0.00",
        usageLimit: form.usageLimit.trim() ? Number(form.usageLimit) : null,
        expiresAt: form.expiresAt.trim() ? new Date(`${form.expiresAt}T23:59:59Z`).toISOString() : null,
        isActive: form.isActive,
      };
      const res = await fetch("/api/admin/coupons", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg({ kind: "err", text: d.error ?? "Failed to save discount code." });
        return;
      }
      setMsg({
        kind: "ok",
        text: editingId
          ? `Updated promo code ${payload.code}. Live storefront promos updated.`
          : `Created promo code ${payload.code}. Active codes automatically display on the landing page & promo modal.`,
      });
      setOpenForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(c: CouponRow) {
    setMsg(null);
    const res = await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
    });
    if (res.ok) {
      setMsg({
        kind: "ok",
        text: `${c.code} is now ${!c.isActive ? "ACTIVE and eligible for the landing page promo band" : "PAUSED"}.`,
      });
      await load();
    }
  }

  async function deleteCoupon(id: string) {
    setMsg(null);
    const res = await fetch("/api/admin/coupons", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setMsg({ kind: "ok", text: "Discount code deleted." });
      setConfirmDeleteId(null);
      await load();
    } else {
      const d = (await res.json()) as { error?: string };
      setMsg({ kind: "err", text: d.error ?? "Failed to delete coupon." });
    }
  }

  function copyCode(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((cur) => (cur === code ? null : cur)), 1800);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Discounts &amp; Promo Codes</h1>
          <p className="text-xs text-[#635a52]">
            Assign a unique code to each category or leave it Storewide. Product cards display only their matching category code, and checkout enforces category eligibility automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-2 bg-[#161311] px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823]"
        >
          <Plus className="h-3.5 w-3.5" /> New Discount Code
        </button>
      </div>

      {msg && (
        <div
          className={`border px-4 py-2.5 text-xs ${
            msg.kind === "err"
              ? "border-[#8b1e24] bg-[#f7f0ef] text-[#8b1e24]"
              : "border-[#c9bfae] bg-[#efeae1] text-[#2b241d]"
          }`}
        >
          {msg.text}
        </div>
      )}

      {openForm && (
        <form onSubmit={submitForm} className="space-y-4 border border-[#161311] bg-white p-6 text-xs">
          <div className="flex items-center justify-between border-b border-[#ece6dc] pb-3">
            <h2 className="font-semibold uppercase tracking-[0.12em]">
              {editingId ? "Edit Discount Code" : "Create Discount Code"}
            </h2>
            <button type="button" onClick={() => setOpenForm(false)} aria-label="Close form">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
                Code *
              </label>
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })}
                placeholder="SAVE15"
                className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm uppercase"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
                Discount Type *
              </label>
              <select
                value={form.discountType}
                onChange={(e) => setForm({ ...form, discountType: e.target.value as "PERCENTAGE" | "FIXED" })}
                className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-sm"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed Amount ($ USD)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
                Value *
              </label>
              <input
                required
                value={form.discountValue}
                onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                placeholder={form.discountType === "PERCENTAGE" ? "15" : "25.00"}
                className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
                Promo Message (shown on landing page &amp; modal)
              </label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Enjoy 15% off our new season hair edit"
                className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
                Category Scope
              </label>
              <select
                value={form.categorySlug}
                onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-sm"
              >
                <option value="">All Categories (Storewide)</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-[#786f66]">
                Category-specific codes override storewide codes on that category&apos;s cards.
              </p>
            </div>
            <div>
              <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
                Min Order ($ USD)
              </label>
              <input
                value={form.minOrderAmount}
                onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                placeholder="0.00"
                className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
                Usage Limit (optional)
              </label>
              <input
                type="number"
                min={1}
                value={form.usageLimit}
                onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                placeholder="Unlimited"
                className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
                Expiry Date (optional)
              </label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active (live at checkout, landing page banner &amp; occasional promo modal)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpenForm(false)}
              className="border border-[#b5aa9a] px-4 py-2 text-[11px] uppercase tracking-[0.12em]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-[#a83823] px-6 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-white disabled:opacity-60"
            >
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Promo Code"}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Message</th>
              <th className="px-4 py-3">Value</th>
              <th className="px-4 py-3">Min Order</th>
              <th className="px-4 py-3">Used</th>
              <th className="px-4 py-3">Expires</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={9} className="px-4 py-3">
                    <Skeleton className="h-5 w-full" />
                  </td>
                </tr>
              ))
            ) : coupons.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-[#635a52]">
                  No discount codes yet. Click <strong>New Discount Code</strong> to launch a promo.
                </td>
              </tr>
            ) : (
              coupons.map((c) => {
                const expired = Boolean(c.expiresAt && new Date(c.expiresAt).getTime() < Date.now());
                return (
                  <tr key={c.id} className="hover:bg-[#f7f4ef]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#a83823]">
                      <button
                        type="button"
                        onClick={() => copyCode(c.code)}
                        className="inline-flex items-center gap-1.5 hover:underline"
                        title="Copy code"
                      >
                        {c.code}
                        {copiedCode === c.code ? (
                          <Check className="h-3 w-3 text-[#2b241d]" />
                        ) : (
                          <Copy className="h-3 w-3 text-[#8a7e72]" />
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {c.categoryName ? (
                        <span className="inline-block border border-[#d6c4a4] bg-[#efeae1] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[#2b241d]">
                          {c.categoryName}
                        </span>
                      ) : (
                        <span className="inline-block bg-[#f4f1ec] px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] text-[#786f66]">
                          Storewide
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate">{c.description ?? "—"}</td>
                    <td className="px-4 py-3 font-mono">
                      {c.discountType === "PERCENTAGE"
                        ? `${Number(c.discountValue)}%`
                        : `$${Number(c.discountValue).toFixed(2)}`}
                    </td>
                    <td className="px-4 py-3 font-mono">${Number(c.minOrderAmount).toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono">
                      {c.usedCount}
                      {c.usageLimit ? `/${c.usageLimit}` : ""}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-[#635a52]">
                      {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : "Never"}
                      {expired && <span className="ml-1 text-[#8b1e24]">(EXPIRED)</span>}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void toggleActive(c)}
                        className={`px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] ${
                          c.isActive && !expired
                            ? "border border-[#c9bfae] bg-[#efeae1] text-[#2b241d]"
                            : "bg-[#f4f1ec] text-[#786f66]"
                        }`}
                      >
                        {c.isActive ? (expired ? "EXPIRED" : "ACTIVE") : "PAUSED"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2.5">
                      <button
                        type="button"
                        onClick={() => startEdit(c)}
                        className="inline-flex items-center gap-1 text-[#161311] hover:text-[#a83823]"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      {confirmDeleteId === c.id ? (
                        <button
                          type="button"
                          onClick={() => void deleteCoupon(c.id)}
                          className="font-semibold text-[#8b1e24] underline"
                        >
                          Confirm?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(c.id)}
                          className="inline-flex items-center gap-1 text-[#8b1e24] hover:underline"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
