"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Plus, Trash2, X } from "lucide-react";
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
  liveOrderCount: number;
  demoOrderCount: number;
  category: { name: string };
  variants: Array<{ id: string; availabilityStatus: string; inventory: { localStock: number } | null }>;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [demoSupplierProductCount, setDemoSupplierProductCount] = useState(0);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [filter, setFilter] = useState<"ALL" | "LIVE" | "DEMO">("ALL");
  const [openCreate, setOpenCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [sku, setSku] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [basePrice, setBasePrice] = useState("129.00");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [pendingDelete, setPendingDelete] = useState<AdminProductRow | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [includeDemoSupplierProducts, setIncludeDemoSupplierProducts] = useState(true);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/products");
    if (res.ok) {
      const data = (await res.json()) as {
        products: AdminProductRow[];
        demoSupplierProductCount?: number;
      };
      setProducts(data.products);
      setDemoSupplierProductCount(data.demoSupplierProductCount ?? 0);
    }
  }

  useEffect(() => {
    void load();
    void fetch("/api/admin/categories-list").then(async (r) => {
      if (r.ok) {
        const d = (await r.json()) as { categories: Array<{ id: string; name: string }> };
        setCategories(d.categories);
        if (d.categories[0]) setCategoryId(d.categories[0].id);
      }
    });
  }, []);

  const demoProducts = useMemo(() => products.filter((p) => p.isDemo), [products]);
  const liveProducts = useMemo(() => products.filter((p) => !p.isDemo), [products]);
  const filteredProducts = useMemo(() => {
    if (filter === "LIVE") return liveProducts;
    if (filter === "DEMO") return demoProducts;
    return products;
  }, [filter, products, liveProducts, demoProducts]);

  const demoLinkedOrderEstimate = useMemo(
    () => demoProducts.reduce((sum, p) => sum + (p.demoOrderCount > 0 ? 1 : 0), 0),
    [demoProducts]
  );

  async function createProduct(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, sku, categoryId, basePrice, description, status: "DRAFT" }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) setMsg({ kind: "err", text: d.error ?? "Failed to create product" });
    else {
      setTitle("");
      setSku("");
      setDescription("");
      setOpenCreate(false);
      setMsg({ kind: "ok", text: "Draft product created." });
      await load();
    }
  }

  async function toggleStatus(p: AdminProductRow, status: "ACTIVE" | "DRAFT" | "ARCHIVED") {
    setMsg(null);
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, status }),
    });
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setMsg({ kind: "err", text: d.error ?? "Failed to update product status." });
      return;
    }
    setMsg({ kind: "ok", text: `"${p.title}" updated to ${status}.` });
    await load();
  }

  async function confirmSingleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pendingDelete.id,
          forceDemoOrders: pendingDelete.demoOrderCount > 0,
        }),
      });
      const d = (await res.json()) as { error?: string; deletedDemoOrders?: number };
      if (!res.ok) {
        setMsg({ kind: "err", text: d.error ?? "Failed to delete product." });
      } else {
        const extra =
          d.deletedDemoOrders && d.deletedDemoOrders > 0
            ? ` Cleaned up ${d.deletedDemoOrders} empty demo order${d.deletedDemoOrders === 1 ? "" : "s"}.`
            : "";
        setMsg({ kind: "ok", text: `Deleted "${pendingDelete.title}".${extra}` });
        await load();
      }
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  async function confirmBulkDeleteDemo() {
    setDeleting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deleteDemo: true,
          includeDemoSupplierProducts,
        }),
      });
      const d = (await res.json()) as {
        error?: string;
        deletedProducts?: number;
        deletedDemoOrders?: number;
        deletedDemoSupplierProducts?: number;
        skippedProducts?: Array<{ title: string }>;
      };
      if (!res.ok) {
        setMsg({ kind: "err", text: d.error ?? "Failed to delete demo mockups." });
      } else {
        const parts = [`Deleted ${d.deletedProducts ?? 0} mockup product${d.deletedProducts === 1 ? "" : "s"}`];
        if (d.deletedDemoOrders) {
          parts.push(`${d.deletedDemoOrders} demo order${d.deletedDemoOrders === 1 ? "" : "s"}`);
        }
        if (d.deletedDemoSupplierProducts) {
          parts.push(
            `${d.deletedDemoSupplierProducts} mock supplier listing${d.deletedDemoSupplierProducts === 1 ? "" : "s"}`
          );
        }
        const skippedNote =
          d.skippedProducts && d.skippedProducts.length > 0
            ? ` Skipped ${d.skippedProducts.length} linked to live customer orders.`
            : "";
        setMsg({ kind: "ok", text: `${parts.join(", ")}.${skippedNote}` });
        setFilter("ALL");
        await load();
      }
      setBulkDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Products</h1>
          <p className="text-xs text-[#635a52]">
            {products.length} catalog listings · {liveProducts.length} live · {demoProducts.length} demo mockups
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {(demoProducts.length > 0 || demoSupplierProductCount > 0) && (
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(true)}
              className="inline-flex items-center gap-2 border border-[#8b1e24] bg-white px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8b1e24] hover:bg-[#8b1e24] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete All Mockups ({demoProducts.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpenCreate((v) => !v)}
            className="inline-flex items-center gap-2 bg-[#161311] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef] hover:bg-[#a83823]"
          >
            <Plus className="h-3.5 w-3.5" /> New Product
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(["ALL", "LIVE", "DEMO"] as const).map((tab) => {
          const count = tab === "ALL" ? products.length : tab === "LIVE" ? liveProducts.length : demoProducts.length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] ${
                filter === tab
                  ? "border-[#161311] bg-[#161311] text-[#f7f4ef]"
                  : "border-[#d6cec2] bg-white text-[#635a52] hover:border-[#161311]"
              }`}
            >
              {tab === "ALL" ? "All" : tab === "LIVE" ? "Live / Imported" : "Demo Mockups"} ({count})
            </button>
          );
        })}
      </div>

      {msg && (
        <div
          className={`border px-4 py-2.5 text-xs ${
            msg.kind === "err"
              ? "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
              : "border-[#2f5d46] bg-[#e5ece7] text-[#2f5d46]"
          }`}
        >
          {msg.text}
        </div>
      )}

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
        <table className="w-full min-w-[840px] text-left text-xs">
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
            {filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[#635a52]">
                  No products in this view.
                </td>
              </tr>
            ) : (
              filteredProducts.map((p) => {
                const totalStock = p.variants.reduce((s, v) => s + (v.inventory?.localStock ?? 0), 0);
                return (
                  <tr key={p.id} className="hover:bg-[#f7f4ef]">
                    <td className="px-4 py-3 font-mono text-[11px]">{p.sku}</td>
                    <td className="px-4 py-3 font-medium">
                      {p.title}{" "}
                      {p.isDemo && (
                        <span className="ml-1 bg-[#f5ebdc] px-1.5 py-0.5 font-mono text-[9px] text-[#7c4f0b]">
                          DEMO
                        </span>
                      )}
                      {p.liveOrderCount > 0 && (
                        <span className="ml-1 bg-[#e5ece7] px-1.5 py-0.5 font-mono text-[9px] text-[#2f5d46]">
                          {p.liveOrderCount} LIVE ORDER{p.liveOrderCount === 1 ? "" : "S"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#635a52]">{p.category.name}</td>
                    <td className="px-4 py-3 font-mono">{p.variants.length} ({totalStock} units)</td>
                    <td className="px-4 py-3 font-mono font-semibold">{formatMoney(p.basePrice, p.baseCurrency)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          p.status === "ACTIVE"
                            ? "bg-[#e5ece7] text-[#2f5d46]"
                            : p.status === "DRAFT"
                            ? "bg-[#f5ebdc] text-[#7c4f0b]"
                            : "bg-[#ede8df] text-[#635a52]"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                      {p.status !== "ACTIVE" && (
                        <button type="button" onClick={() => void toggleStatus(p, "ACTIVE")} className="font-semibold text-[#2f5d46] hover:underline">
                          Publish
                        </button>
                      )}
                      {p.status === "ACTIVE" && (
                        <button type="button" onClick={() => void toggleStatus(p, "DRAFT")} className="text-[#635a52] hover:underline">
                          Draft
                        </button>
                      )}
                      {p.status !== "ARCHIVED" && (
                        <button type="button" onClick={() => void toggleStatus(p, "ARCHIVED")} className="text-[#635a52] hover:underline">
                          Archive
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingDelete(p)}
                        className="inline-flex items-center gap-1 font-semibold text-[#8b1e24] hover:underline"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Single Product Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/75 p-4">
          <div className="w-full max-w-md border border-[#161311] bg-[#f7f4ef] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#d6cec2] pb-3">
              <div className="flex items-center gap-2 text-[#8b1e24]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-[0.12em]">Delete Product</h2>
              </div>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#3f3833]">
              <p>
                You are about to permanently delete <strong>{pendingDelete.title}</strong>{" "}
                (<span className="font-mono">{pendingDelete.sku}</span>), including all variants, stock records, images, reviews, cart items, and wishlist references.
              </p>

              {pendingDelete.liveOrderCount > 0 ? (
                <div className="border border-[#8b1e24] bg-[#f3e3e4] p-3 text-[#8b1e24]">
                  This product is referenced by <strong>{pendingDelete.liveOrderCount}</strong> live customer order
                  {pendingDelete.liveOrderCount === 1 ? "" : "s"} and cannot be deleted. Archive it instead to preserve order history.
                </div>
              ) : pendingDelete.demoOrderCount > 0 ? (
                <div className="border border-[#7c4f0b] bg-[#f5ebdc] p-3 text-[#7c4f0b]">
                  This product appears in <strong>{pendingDelete.demoOrderCount}</strong> demo order
                  {pendingDelete.demoOrderCount === 1 ? "" : "s"}. Deleting it will also remove those demo order item
                  {pendingDelete.demoOrderCount === 1 ? "" : "s"} (and any demo order left empty).
                </div>
              ) : null}
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="border border-[#b5aa9a] bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                Cancel
              </button>
              {pendingDelete.liveOrderCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = pendingDelete;
                    setPendingDelete(null);
                    void toggleStatus(target, "ARCHIVED");
                  }}
                  className="bg-[#161311] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef]"
                >
                  Archive Instead
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void confirmSingleDelete()}
                  disabled={deleting}
                  className="bg-[#8b1e24] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white disabled:opacity-60"
                >
                  {deleting ? "Deleting..." : "Confirm Delete"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete All Demo Mockups Modal */}
      {bulkDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/75 p-4">
          <div className="w-full max-w-lg border border-[#161311] bg-[#f7f4ef] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#d6cec2] pb-3">
              <div className="flex items-center gap-2 text-[#8b1e24]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-[0.12em]">Delete All Demo Mockups</h2>
              </div>
              <button
                type="button"
                aria-label="Close bulk delete dialog"
                onClick={() => setBulkDeleteOpen(false)}
                disabled={deleting}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#3f3833]">
              <p>
                This will permanently remove <strong>{demoProducts.length}</strong> demo/mockup product
                {demoProducts.length === 1 ? "" : "s"} (marked <span className="bg-[#f5ebdc] px-1 font-mono text-[10px] text-[#7c4f0b]">DEMO</span>)
                {demoLinkedOrderEstimate > 0 ? " along with any demo-only order items referencing them." : "."}
              </p>

              <div className="border border-[#2f5d46] bg-[#e5ece7] p-3 text-[#2f5d46]">
                <strong>Protected:</strong> All <strong>{liveProducts.length}</strong> custom / AliExpress-imported product
                {liveProducts.length === 1 ? "" : "s"}, live customer orders, categories, user accounts, and AliExpress OAuth settings will remain untouched.
              </div>

              {demoSupplierProductCount > 0 && (
                <label className="flex items-start gap-2.5 border border-[#d6cec2] bg-white p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDemoSupplierProducts}
                    onChange={(e) => setIncludeDemoSupplierProducts(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Also delete <strong>{demoSupplierProductCount}</strong> mock supplier catalog listing
                    {demoSupplierProductCount === 1 ? "" : "s"} from the simulated DEMO supplier (unlinked after product deletion).
                  </span>
                </label>
              )}
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBulkDeleteOpen(false)}
                disabled={deleting}
                className="border border-[#b5aa9a] bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmBulkDeleteDemo()}
                disabled={deleting}
                className="bg-[#8b1e24] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white disabled:opacity-60"
              >
                {deleting ? "Removing Mockups..." : "Delete All Mockups"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
