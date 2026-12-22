"use client";

import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { formatMoney } from "@tramea/shared";

interface AdminProductRow {
  id: string;
  sku: string;
  slug: string;
  title: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  basePrice: string;
  baseCurrency: string;
  isDemo: boolean;
  category: { name: string };
  variants: Array<{ id: string; availabilityStatus: string; inventory: { localStock: number } | null }>;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [openCreate, setOpenCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [sku, setSku] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [basePrice, setBasePrice] = useState("129.00");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/products");
    if (res.ok) {
      const data = (await res.json()) as { products: AdminProductRow[] };
      setProducts(data.products);
    }
  }

  useEffect(() => {
    void load();
    // Grab categories directly from public endpoint or lightweight lookup
    void fetch("/api/admin/categories-list").then(async (r) => {
      if (r.ok) {
        const d = (await r.json()) as { categories: Array<{ id: string; name: string }> };
        setCategories(d.categories);
        if (d.categories[0]) setCategoryId(d.categories[0].id);
      }
    });
  }, []);

  async function createProduct(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, sku, categoryId, basePrice, description, status: "DRAFT" }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) setMsg(d.error ?? "Failed to create product");
    else {
      setTitle("");
      setSku("");
      setDescription("");
      setOpenCreate(false);
      setMsg("Draft product created.");
      await load();
    }
  }

  async function toggleStatus(p: AdminProductRow, status: "ACTIVE" | "DRAFT" | "ARCHIVED") {
    await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, status }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Products</h1>
          <p className="text-xs text-[#635a52]">{products.length} catalog listings (demo &amp; custom).</p>
        </div>
        <button
          type="button"
          onClick={() => setOpenCreate((v) => !v)}
          className="inline-flex items-center gap-2 bg-[#161311] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef] hover:bg-[#a83823]"
        >
          <Plus className="h-3.5 w-3.5" /> New Product
        </button>
      </div>

      {msg && <div className="border border-[#d6cec2] bg-[#ede8df] px-4 py-2.5 text-xs">{msg}</div>}

      {openCreate && (
        <form onSubmit={createProduct} className="grid gap-4 border border-[#161311] bg-white p-6 sm:grid-cols-2">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Product title" className="border border-[#b5aa9a] px-3 py-2 text-sm" />
          <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Master SKU (e.g. TRM-NEW-01)" className="border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="border border-[#b5aa9a] px-3 py-2 text-sm">
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input required value={basePrice} onChange={(e) => setBasePrice(e.target.value)} placeholder="Base Price (USD)" className="border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
          <textarea required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Editorial description..." className="border border-[#b5aa9a] px-3 py-2 text-sm sm:col-span-2" rows={3} />
          <button type="submit" className="w-fit bg-[#a83823] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white">
            Save Draft Product
          </button>
        </form>
      )}

      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Variants</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {products.map((p) => {
              const totalStock = p.variants.reduce((s, v) => s + (v.inventory?.localStock ?? 0), 0);
              return (
                <tr key={p.id} className="hover:bg-[#f7f4ef]">
                  <td className="px-4 py-3 font-mono text-[11px]">{p.sku}</td>
                  <td className="px-4 py-3 font-medium">
                    {p.title}{" "}
                    {p.isDemo && <span className="ml-1 bg-[#f5ebdc] px-1.5 py-0.5 font-mono text-[9px] text-[#7c4f0b]">DEMO</span>}
                  </td>
                  <td className="px-4 py-3 text-[#635a52]">{p.category.name}</td>
                  <td className="px-4 py-3 font-mono">{p.variants.length} ({totalStock} units)</td>
                  <td className="px-4 py-3 font-mono font-semibold">{formatMoney(p.basePrice, p.baseCurrency)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${p.status === "ACTIVE" ? "bg-[#e5ece7] text-[#2f5d46]" : p.status === "DRAFT" ? "bg-[#f5ebdc] text-[#7c4f0b]" : "bg-[#ede8df] text-[#635a52]"}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {p.status !== "ACTIVE" && (
                      <button type="button" onClick={() => void toggleStatus(p, "ACTIVE")} className="font-semibold text-[#2f5d46] hover:underline">Publish</button>
                    )}
                    {p.status === "ACTIVE" && (
                      <button type="button" onClick={() => void toggleStatus(p, "DRAFT")} className="text-[#635a52] hover:underline">Draft</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
