"use client";

import React, { useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import { formatMoney } from "@tramea/shared";

interface SupplierRow {
  id: string;
  code: string;
  name: string;
  adapterKey: string;
  isDemo: boolean;
}

interface PreviewProduct {
  externalProductId: string;
  sourceUrl: string;
  title: string;
  description: string;
  categoryHint: string;
  images: string[];
  baseCost: string;
  shippingCost: string;
  variants: Array<{ externalVariantId: string; sku: string; attributes: Record<string, string>; costPrice: string; stockQuantity: number }>;
}

export default function AdminImporterPage() {
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PreviewProduct[]>([]);
  const [preview, setPreview] = useState<PreviewProduct | null>(null);
  const [stagedId, setStagedId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("149.99");
  const [editCategory, setEditCategory] = useState("womens-clothing");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/admin/suppliers")
      .then((r) => r.json())
      .then((d: { suppliers?: SupplierRow[] }) => {
        const list = d.suppliers ?? [];
        setSuppliers(list);
        const ae = list.find((s) => s.adapterKey === "aliexpress");
        const mock = list.find((s) => s.adapterKey === "mock") ?? list[0];
        if (ae) setSupplierId(ae.id);
        else if (mock) setSupplierId(mock.id);
      });
  }, []);

  async function handlePreview(urlOverride?: string) {
    setBusy(true);
    setMsg(null);
    setStagedId(null);
    try {
      const res = await fetch("/api/admin/importer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "preview", supplierId, sourceUrl: urlOverride ?? sourceUrl }),
      });
      const data = (await res.json()) as { preview?: PreviewProduct; error?: string };
      if (!res.ok || !data.preview) {
        setMsg({ kind: "err", text: data.error ?? "Preview failed" });
        return;
      }
      setPreview(data.preview);
      setEditTitle(data.preview.title);
      setEditCategory(data.preview.categoryHint ?? "womens-clothing");
      const landed = Number(data.preview.baseCost) + Number(data.preview.shippingCost);
      setEditPrice((landed * 2.4).toFixed(2));
    } finally {
      setBusy(false);
    }
  }

  async function handleStage() {
    if (!preview) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/importer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "stage", supplierId, sourceUrl: preview.sourceUrl }),
      });
      const data = (await res.json()) as { staged?: { id: string }; error?: string };
      if (!res.ok || !data.staged) setMsg({ kind: "err", text: data.error ?? "Stage failed" });
      else {
        setStagedId(data.staged.id);
        setMsg({ kind: "ok", text: "Product staged into Supplier Catalogue. Edit details below and save as Draft or Publish." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish(publishNow: boolean) {
    if (!stagedId) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/importer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "publish",
          supplierProductId: stagedId,
          title: editTitle,
          retailPrice: editPrice,
          categorySlug: editCategory,
          publishNow,
        }),
      });
      const data = (await res.json()) as { product?: { sku: string; status: string }; error?: string };
      if (!res.ok || !data.product) setMsg({ kind: "err", text: data.error ?? "Publish failed" });
      else {
        setMsg({
          kind: "ok",
          text: `${publishNow ? "Published" : "Saved as Draft"}: ${data.product.sku} (${data.product.status}) with auto-mapped variants!`,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/importer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "search", supplierId, query: searchQuery }),
    });
    const data = (await res.json()) as { results?: PreviewProduct[]; error?: string };
    if (!res.ok) {
      setMsg({ kind: "err", text: data.error ?? "Search failed" });
      return;
    }
    setSearchResults(data.results ?? []);
    if ((data.results ?? []).length === 0) {
      setMsg({ kind: "err", text: "No products matched that search term." });
    }
  }

  const activeSupplier = suppliers.find((s) => s.id === supplierId);
  const isAliExpress = activeSupplier?.adapterKey === "aliexpress";

  return (
    <div className="space-y-8">
      <div>
        <span className="bg-[#e5ece7] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#2f5d46]">
          READ-ONLY LIVE ALIEXPRESS-DROPSHIP &amp; DEMO MOCK SUPPORTED
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Miterline Product Importer</h1>
        <p className="text-xs text-[#635a52]">
          Select <strong>AliExpress Open Platform</strong> to search live AliExpress products or paste any AliExpress product URL/ID (after completing OAuth), then preview, set Miterline margins, and publish straight to TRAMÉA.
        </p>
      </div>

      {msg && (
        <div className={`border px-4 py-3 text-xs ${msg.kind === "ok" ? "border-[#2f5d46] bg-[#e5ece7] text-[#2f5d46]" : "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"}`}>
          {msg.text}
        </div>
      )}

      {/* URL Importer */}
      <div className="border border-[#d6cec2] bg-white p-6 space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">Import by URL or Supplier ID</h2>
        <div className="grid gap-3 md:grid-cols-12">
          <select
            value={supplierId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSupplierId(nextId);
              const nextSup = suppliers.find((s) => s.id === nextId);
              if (nextSup?.adapterKey === "aliexpress" && sourceUrl.startsWith("mock://")) {
                setSourceUrl("");
              }
            }}
            className="border border-[#b5aa9a] px-3 py-2.5 text-xs md:col-span-4"
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.adapterKey.toUpperCase()})
              </option>
            ))}
          </select>
          <input
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder={
              isAliExpress
                ? "Paste https://www.aliexpress.com/item/100500XXXX.html or numeric product ID"
                : "Paste URL or mock ID like MOCK-CL-003"
            }
            className="border border-[#b5aa9a] px-3 py-2.5 font-mono text-xs md:col-span-6"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePreview()}
            className="inline-flex items-center justify-center gap-1.5 bg-[#161311] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef] hover:bg-[#a83823] md:col-span-2"
          >
            <Download className="h-3.5 w-3.5" /> Preview
          </button>
        </div>
      </div>

      {/* Preview & Stage Editor */}
      {preview && (
        <div className="grid gap-6 border border-[#161311] bg-white p-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <img src={preview.images[0] ?? "/images/cat-clothing.jpg"} alt={preview.title} className="aspect-[3/4] w-full object-cover bg-[#ede8df]" />
            <p className="mt-2 font-mono text-[10px] text-[#635a52]">EXT ID: {preview.externalProductId}</p>
          </div>
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap gap-3 text-xs">
              <span className="bg-[#ede8df] px-3 py-1 font-mono">Supplier Cost: {formatMoney(preview.baseCost, "USD")}</span>
              <span className="bg-[#ede8df] px-3 py-1 font-mono">Shipping: {formatMoney(preview.shippingCost, "USD")}</span>
              <span className="bg-[#ede8df] px-3 py-1 font-mono">{preview.variants.length} Variants</span>
            </div>

            <div>
              <label className="text-[11px] font-semibold uppercase text-[#635a52]">Storefront Title</label>
              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-semibold uppercase text-[#635a52]">Target Category</label>
                <select value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 text-sm">
                  <option value="womens-clothing">Women&apos;s Clothing</option>
                  <option value="lingerie-underwear">Lingerie &amp; Intimates</option>
                  <option value="hair-extensions">Hair Extensions &amp; Wigs</option>
                  <option value="accessories">Accessories</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase text-[#635a52]">Retail Selling Price (USD)</label>
                <input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2 font-mono text-sm" />
              </div>
            </div>

            <div className="max-h-40 overflow-y-auto border border-[#d6cec2]">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-[#ede8df] text-[#635a52]">
                  <tr><th className="p-2">SKU</th><th className="p-2">Attributes</th><th className="p-2">Cost</th><th className="p-2">Stock</th></tr>
                </thead>
                <tbody className="divide-y divide-[#d6cec2]">
                  {preview.variants.map((v) => (
                    <tr key={v.externalVariantId}>
                      <td className="p-2">{v.sku}</td>
                      <td className="p-2">{Object.values(v.attributes).filter(Boolean).join(" / ")}</td>
                      <td className="p-2">${v.costPrice}</td>
                      <td className="p-2">{v.stockQuantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {!stagedId ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStage()}
                  className="bg-[#161311] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#a83823]"
                >
                  1. Stage Supplier Listing
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePublish(false)}
                    className="border border-[#161311] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#ede8df]"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePublish(true)}
                    className="bg-[#a83823] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#8c2d1b]"
                  >
                    Publish to Storefront
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mock Catalog Search */}
      <div className="border border-[#d6cec2] bg-white p-6 space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">
          Search Selected Supplier Catalog (Live AliExpress or Mock)
        </h2>
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search silk, blazer, lace wig, cuff..."
            className="flex-1 border border-[#b5aa9a] px-3 py-2 text-xs"
          />
          <button type="submit" className="inline-flex items-center gap-1.5 border border-[#161311] px-4 py-2 text-xs font-semibold uppercase">
            <Search className="h-3.5 w-3.5" /> Search
          </button>
        </form>
        {searchResults.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 pt-2">
            {searchResults.map((item) => (
              <div key={item.externalProductId} className="border border-[#d6cec2] p-3 text-xs flex flex-col justify-between">
                <div>
                  <img src={item.images[0] ?? "/images/cat-clothing.jpg"} alt={item.title} className="aspect-[3/4] w-full object-cover bg-[#ede8df]" />
                  <p className="mt-2 font-mono text-[10px] text-[#7c4f0b]">{item.externalProductId}</p>
                  <p className="mt-1 font-medium">{item.title}</p>
                  <p className="mt-1 font-mono text-[#635a52]">Cost ${item.baseCost} + ${item.shippingCost} ship</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSourceUrl(item.sourceUrl);
                    void handlePreview(item.sourceUrl);
                  }}
                  className="mt-3 w-full bg-[#161311] py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#a83823]"
                >
                  Load Preview
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
