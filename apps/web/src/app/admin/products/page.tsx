"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Download, ExternalLink, Pencil, Plus, RefreshCw, Search, Sparkles, Star, Trash2, Video, X } from "lucide-react";
import { formatMoney } from "@tramea/shared";
import { SIZE_GUIDE_OPTIONS, type SizeGuideType } from "@/lib/size-guide";
import { Skeleton } from "@/components/skeleton";

interface AdminVariantRow {
  id: string;
  sku: string;
  title: string;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  length: string | null;
  price: string;
  compareAtPrice: string | null;
  availabilityStatus: string;
  isActive: boolean;
  inventory: { localStock: number } | null;
}

interface AdminImageRow {
  id: string;
  url: string;
  altText: string;
  isPrimary: boolean;
  variantColor: string | null;
}

interface AdminVideoRow {
  id: string;
  url: string;
  posterUrl?: string | null;
  title?: string | null;
  source?: "supplier" | "manual";
}

interface AdminProductRow {
  id: string;
  sku: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  categoryId: string;
  sizeGuideType: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  basePrice: string;
  compareAtPrice: string | null;
  baseCurrency: string;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isDemo: boolean;
  liveOrderCount: number;
  demoOrderCount: number;
  category: { id: string; name: string };
  images: AdminImageRow[];
  videos?: AdminVideoRow[];
  variants: AdminVariantRow[];
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [demoSupplierProductCount, setDemoSupplierProductCount] = useState(0);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [filter, setFilter] = useState<"ALL" | "LIVE" | "FEATURED" | "DEMO">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [openCreate, setOpenCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [sku, setSku] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [basePrice, setBasePrice] = useState("129.00");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Edit Modal state
  const [editing, setEditing] = useState<AdminProductRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editSizeGuide, setEditSizeGuide] = useState<SizeGuideType>("APPAREL");
  const [editStatus, setEditStatus] = useState<"DRAFT" | "ACTIVE" | "ARCHIVED">("ACTIVE");
  const [editCompareAt, setEditCompareAt] = useState("");
  const [editFeatured, setEditFeatured] = useState(false);
  const [editBestseller, setEditBestseller] = useState(false);
  const [editNewArrival, setEditNewArrival] = useState(false);
  const [editVariants, setEditVariants] = useState<
    Record<string, { price: string; compareAtPrice: string; stock: string }>
  >({});
  const [bulkPriceInput, setBulkPriceInput] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageColor, setNewImageColor] = useState("");
  const [newVideoUrl, setNewVideoUrl] = useState("");
  const [newVideoPoster, setNewVideoPoster] = useState("");
  const [newVideoTitle, setNewVideoTitle] = useState("");
  const [syncingVideo, setSyncingVideo] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  // Delete modals & bulk selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingDelete, setPendingDelete] = useState<AdminProductRow | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkSelectedDeleteOpen, setBulkSelectedDeleteOpen] = useState(false);
  const [includeDemoSupplierProducts, setIncludeDemoSupplierProducts] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [bulkUpdating, setBulkUpdating] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/products");
    if (res.ok) {
      const data = (await res.json()) as {
        products: AdminProductRow[];
        demoSupplierProductCount?: number;
      };
      setProducts(data.products);
      setDemoSupplierProductCount(data.demoSupplierProductCount ?? 0);
      if (editing) {
        const refreshed = data.products.find((p) => p.id === editing.id);
        if (refreshed) setEditing(refreshed);
      }
    }
    setLoadingList(false);
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearchQuery(q);
    void load();
    void fetch("/api/admin/categories-list").then(async (r) => {
      if (r.ok) {
        const d = (await r.json()) as { categories: Array<{ id: string; name: string }> };
        setCategories(d.categories);
        if (d.categories[0]) setCategoryId(d.categories[0].id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const demoProducts = useMemo(() => products.filter((p) => p.isDemo), [products]);
  const liveProducts = useMemo(() => products.filter((p) => !p.isDemo), [products]);
  const featuredProducts = useMemo(() => products.filter((p) => p.isFeatured), [products]);

  const filteredProducts = useMemo(() => {
    const base =
      filter === "LIVE"
        ? liveProducts
        : filter === "DEMO"
        ? demoProducts
        : filter === "FEATURED"
        ? featuredProducts
        : products;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((p) => {
      if (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.category.name.toLowerCase().includes(q)
      ) {
        return true;
      }
      return p.variants.some(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          (v.color?.toLowerCase().includes(q) ?? false) ||
          (v.size?.toLowerCase().includes(q) ?? false) ||
          (v.length?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [filter, searchQuery, products, liveProducts, demoProducts, featuredProducts]);

  const demoLinkedOrderEstimate = useMemo(
    () => demoProducts.reduce((sum, p) => sum + (p.demoOrderCount > 0 ? 1 : 0), 0),
    [demoProducts]
  );

  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.includes(p.id)),
    [products, selectedIds]
  );
  const selectedUnpublishedProducts = useMemo(
    () => selectedProducts.filter((p) => p.status !== "ACTIVE"),
    [selectedProducts]
  );
  const selectedActiveProducts = useMemo(
    () => selectedProducts.filter((p) => p.status === "ACTIVE"),
    [selectedProducts]
  );
  const selectedDeletableProducts = useMemo(
    () => selectedProducts.filter((p) => p.liveOrderCount === 0),
    [selectedProducts]
  );
  const selectedLockedProducts = useMemo(
    () => selectedProducts.filter((p) => p.liveOrderCount > 0),
    [selectedProducts]
  );
  const selectedWithDemoOrders = useMemo(
    () => selectedDeletableProducts.filter((p) => p.demoOrderCount > 0),
    [selectedDeletableProducts]
  );
  const allFilteredSelected =
    filteredProducts.length > 0 && filteredProducts.every((p) => selectedIds.includes(p.id));

  function toggleSelectAllFiltered() {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map((p) => p.id));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function openEditModal(p: AdminProductRow) {
    setEditing(p);
    setEditTitle(p.title);
    setEditSubtitle(p.subtitle ?? "");
    setEditDescription(p.description);
    setEditCategoryId(p.categoryId);
    setEditSizeGuide((p.sizeGuideType as SizeGuideType) || "APPAREL");
    setEditStatus(p.status);
    setEditCompareAt(p.compareAtPrice ?? "");
    setEditFeatured(p.isFeatured);
    setEditBestseller(p.isBestseller);
    setEditNewArrival(p.isNewArrival);
    setBulkPriceInput(p.basePrice);
    const vMap: Record<string, { price: string; compareAtPrice: string; stock: string }> = {};
    for (const v of p.variants) {
      vMap[v.id] = {
        price: v.price,
        compareAtPrice: v.compareAtPrice ?? "",
        stock: String(v.inventory?.localStock ?? 0),
      };
    }
    setEditVariants(vMap);
    setNewImageUrl("");
    setNewImageColor("");
    setNewVideoUrl("");
    setNewVideoPoster("");
    setNewVideoTitle("");
  }

  async function saveEditProduct() {
    if (!editing) return;
    setSavingEdit(true);
    setMsg(null);
    try {
      const variantUpdates = editing.variants.map((v) => {
        const draft = editVariants[v.id];
        return {
          id: v.id,
          price: draft?.price ?? v.price,
          compareAtPrice: draft?.compareAtPrice?.trim() ? draft.compareAtPrice.trim() : null,
          stock: Number(draft?.stock ?? v.inventory?.localStock ?? 0),
        };
      });

      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          title: editTitle,
          subtitle: editSubtitle || null,
          description: editDescription,
          categoryId: editCategoryId,
          sizeGuideType: editSizeGuide,
          status: editStatus,
          compareAtPrice: editCompareAt.trim() ? editCompareAt.trim() : null,
          isFeatured: editFeatured,
          isBestseller: editBestseller,
          isNewArrival: editNewArrival,
          variants: variantUpdates,
        }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg({ kind: "err", text: d.error ?? "Failed to save changes." });
        return;
      }
      setMsg({ kind: "ok", text: `Saved "${editTitle}" with updated variant pricing and homepage placement.` });
      setEditing(null);
      await load();
    } finally {
      setSavingEdit(false);
    }
  }

  async function generateEditDescription() {
    if (!editing) return;
    setAiBusy(true);
    setMsg(null);
    try {
      const catName = categories.find((c) => c.id === editCategoryId)?.name ?? editing.category.name;
      const res = await fetch("/api/admin/ai/description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle || editing.title,
          category: catName,
          existingDescription: editDescription,
          variants: editing.variants.slice(0, 12).map((v) => v.title),
        }),
      });
      const d = (await res.json()) as {
        description?: string;
        subtitle?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !d.description) {
        setMsg({ kind: "err", text: d.error ?? "AI description generation failed." });
        return;
      }
      setEditDescription(d.description);
      if (!editSubtitle.trim() && d.subtitle) {
        setEditSubtitle(d.subtitle);
      }
      setMsg({
        kind: "ok",
        text: `Generated description with ${d.model ?? "gemini-3.5-flash-lite"}. Click Save Changes to persist.`,
      });
    } finally {
      setAiBusy(false);
    }
  }

  async function mutateImage(payload: Record<string, unknown>) {
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing.id, ...payload }),
      });
      if (res.ok) {
        const d = (await res.json()) as { product: AdminProductRow };
        setProducts((prev) => prev.map((p) => (p.id === d.product.id ? { ...p, images: d.product.images } : p)));
        setEditing((prev) => (prev ? { ...prev, images: d.product.images } : null));
        setNewImageUrl("");
        setNewImageColor("");
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function mutateVideo(payload: Record<string, unknown>, isSync = false) {
    if (!editing) return;
    if (isSync) setSyncingVideo(true);
    else setSavingEdit(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing.id, ...payload }),
      });
      const d = (await res.json()) as { videos?: AdminVideoRow[]; foundCount?: number; error?: string };
      if (!res.ok) {
        setMsg({ kind: "err", text: d.error ?? "Failed to update product video." });
        return;
      }
      const nextVideos = d.videos ?? [];
      setProducts((prev) => prev.map((p) => (p.id === editing.id ? { ...p, videos: nextVideos } : p)));
      setEditing((prev) => (prev ? { ...prev, videos: nextVideos } : null));
      if (isSync) {
        setMsg({
          kind: "ok",
          text:
            (d.foundCount ?? 0) > 0
              ? `Found and attached ${d.foundCount} video${d.foundCount === 1 ? "" : "s"} from source listing.`
              : "No video was attached to this supplier listing. You can paste a custom MP4 URL below.",
        });
      } else {
        setNewVideoUrl("");
        setNewVideoPoster("");
        setNewVideoTitle("");
      }
    } finally {
      if (isSync) setSyncingVideo(false);
      else setSavingEdit(false);
    }
  }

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

  async function toggleFlag(
    p: AdminProductRow,
    flag: "isFeatured" | "isBestseller" | "isNewArrival"
  ) {
    const nextValue = !p[flag];
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, [flag]: nextValue }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((row) => (row.id === p.id ? { ...row, [flag]: nextValue } : row))
      );
      const label =
        flag === "isFeatured" ? "Featured (Hero/Capsule)" : flag === "isNewArrival" ? "New Arrival" : "Bestseller";
      setMsg({
        kind: "ok",
        text: `${nextValue ? "Added" : "Removed"} "${p.title}" ${nextValue ? "to" : "from"} ${label}.`,
      });
    }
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
        setSelectedIds((prev) => prev.filter((id) => id !== pendingDelete.id));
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

  async function confirmBulkDeleteSelected() {
    const idsToDelete = selectedDeletableProducts.map((p) => p.id);
    if (idsToDelete.length === 0) {
      setBulkSelectedDeleteOpen(false);
      return;
    }
    setDeleting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: idsToDelete,
          forceDemoOrders: true,
        }),
      });
      const d = (await res.json()) as {
        error?: string;
        deletedProducts?: number;
        deletedDemoOrders?: number;
        skippedProducts?: Array<{ title: string }>;
      };
      if (!res.ok) {
        setMsg({ kind: "err", text: d.error ?? "Failed to delete selected products." });
      } else {
        const count = d.deletedProducts ?? 0;
        const parts = [`Deleted ${count} selected product${count === 1 ? "" : "s"}`];
        if (d.deletedDemoOrders) {
          parts.push(`cleaned up ${d.deletedDemoOrders} demo order${d.deletedDemoOrders === 1 ? "" : "s"}`);
        }
        const totalSkipped = (d.skippedProducts?.length ?? 0) + selectedLockedProducts.length;
        const skippedNote =
          totalSkipped > 0
            ? ` Skipped ${totalSkipped} product${totalSkipped === 1 ? "" : "s"} linked to live customer orders.`
            : "";
        setMsg({ kind: "ok", text: `${parts.join(", ")}.${skippedNote}` });
        setSelectedIds([]);
        await load();
      }
      setBulkSelectedDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  async function bulkUpdateSelectedStatus(status: "ACTIVE" | "DRAFT" | "ARCHIVED") {
    if (selectedIds.length === 0 || bulkUpdating) return;
    setBulkUpdating(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selectedIds,
          status,
        }),
      });
      const d = (await res.json()) as {
        error?: string;
        updatedCount?: number;
        alreadyInStatusCount?: number;
      };
      if (!res.ok) {
        setMsg({ kind: "err", text: d.error ?? "Failed to update selected products." });
        return;
      }
      const count = d.updatedCount ?? 0;
      const already = d.alreadyInStatusCount ?? 0;
      const actionLabel =
        status === "ACTIVE"
          ? "Published"
          : status === "DRAFT"
          ? "Moved to draft:"
          : "Archived";
      const alreadyNote =
        already > 0
          ? ` (${already} already ${status === "ACTIVE" ? "published" : status.toLowerCase()})`
          : "";
      setMsg({
        kind: "ok",
        text: `${actionLabel} ${count} selected product${count === 1 ? "" : "s"}${alreadyNote}.`,
      });
      setSelectedIds([]);
      await load();
    } catch {
      setMsg({ kind: "err", text: "Network error while updating selected products." });
    } finally {
      setBulkUpdating(false);
    }
  }

  function renderPriceRange(p: AdminProductRow) {
    const nums = p.variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length === 0) return formatMoney(p.basePrice, p.baseCurrency);
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    return max > min
      ? `${formatMoney(min.toFixed(2), p.baseCurrency)} – ${formatMoney(max.toFixed(2), p.baseCurrency)}`
      : formatMoney(min.toFixed(2), p.baseCurrency);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Products &amp; Homepage Placement</h1>
          <p className="text-xs text-[#635a52]">
            {products.length} listings · {featuredProducts.length} featured · {liveProducts.length} live · {demoProducts.length} demo mockups. Toggle <strong>Featured</strong>, <strong>New</strong>, or <strong>Bestseller</strong> to curate the landing page instantly.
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

      {/* Filter Tabs & Live Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
        {(["ALL", "FEATURED", "LIVE", "DEMO"] as const).map((tab) => {
          const count =
            tab === "ALL"
              ? products.length
              : tab === "FEATURED"
              ? featuredProducts.length
              : tab === "LIVE"
              ? liveProducts.length
              : demoProducts.length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setFilter(tab);
                setSelectedIds([]);
              }}
              className={`border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] ${
                filter === tab
                  ? "border-[#161311] bg-[#161311] text-[#f7f4ef]"
                  : "border-[#d6cec2] bg-white text-[#635a52] hover:border-[#161311]"
              }`}
            >
              {tab === "ALL"
                ? "All"
                : tab === "FEATURED"
                ? "Featured on Homepage"
                : tab === "LIVE"
                ? "Live / Imported"
                : "Demo Mockups"}{" "}
              ({count})
            </button>
          );
        })}
        </div>

        <div className="flex w-full max-w-xs items-center border border-[#b5aa9a] bg-white px-3 py-1.5">
          <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#635a52]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelectedIds([]);
            }}
            placeholder="Filter by title, SKU, category..."
            aria-label="Live search products"
            className="w-full bg-transparent text-xs text-[#161311] placeholder:text-[#635a52] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear product search"
              onClick={() => {
                setSearchQuery("");
                setSelectedIds([]);
              }}
              className="ml-1.5 text-[#635a52] hover:text-[#161311]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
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

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#161311] bg-[#efeae1] px-4 py-2.5 text-xs">
          <p className="font-semibold text-[#161311]">
            {selectedIds.length} product{selectedIds.length === 1 ? "" : "s"} selected
            {selectedUnpublishedProducts.length > 0 && (
              <span className="ml-2 font-normal text-[#635a52]">
                ({selectedUnpublishedProducts.length} unpublished)
              </span>
            )}
            {selectedLockedProducts.length > 0 && (
              <span className="ml-2 font-normal text-[#8b1e24]">
                ({selectedLockedProducts.length} linked to live orders — delete skipped)
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkUpdating || deleting}
              onClick={() => setSelectedIds([])}
              className="border border-[#b5aa9a] bg-white px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#635a52] hover:border-[#161311] disabled:opacity-60"
            >
              Clear
            </button>
            {selectedUnpublishedProducts.length > 0 && (
              <button
                type="button"
                disabled={bulkUpdating || deleting}
                onClick={() => void bulkUpdateSelectedStatus("ACTIVE")}
                className="inline-flex items-center gap-1.5 bg-[#2b241d] px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#f7f4ef] hover:bg-[#161311] disabled:opacity-60"
              >
                <CheckCircle2 className="h-3 w-3" />
                {bulkUpdating
                  ? "Publishing..."
                  : `Publish Selected (${selectedUnpublishedProducts.length})`}
              </button>
            )}
            {selectedActiveProducts.length > 0 && (
              <button
                type="button"
                disabled={bulkUpdating || deleting}
                onClick={() => void bulkUpdateSelectedStatus("DRAFT")}
                className="border border-[#161311] bg-white px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#161311] hover:bg-[#f7f4ef] disabled:opacity-60"
              >
                Move to Draft ({selectedActiveProducts.length})
              </button>
            )}
            <button
              type="button"
              disabled={bulkUpdating || deleting}
              onClick={() => setBulkSelectedDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 bg-[#8b1e24] px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-[#6f161b] disabled:opacity-60"
            >
              <Trash2 className="h-3 w-3" /> Delete Selected ({selectedIds.length})
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto border border-[#d6cec2] bg-white">
        <table className="w-full min-w-[1060px] text-left text-xs">
          <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.1em] text-[#635a52]">
            <tr>
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all visible products"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAllFiltered}
                  className="h-4 w-4 cursor-pointer accent-[#a83823]"
                />
              </th>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Variants</th>
              <th className="px-4 py-3">Price Range</th>
              <th className="px-4 py-3">Homepage Placement</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d6cec2]">
            {loadingList ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} aria-hidden="true">
                  <td className="px-3 py-3"><Skeleton className="h-4 w-4" /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-12 w-10 shrink-0" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-44" />
                        <Skeleton className="h-2.5 w-24" />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><Skeleton className="h-3 w-20" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-3 w-16" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-3 w-20" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-5 w-32" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-14" /></td>
                  <td className="px-4 py-3"><Skeleton className="ml-auto h-4 w-24" /></td>
                </tr>
              ))
            ) : filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-[#635a52]">
                  No products in this view.
                </td>
              </tr>
            ) : (
              filteredProducts.map((p) => {
                const totalStock = p.variants.reduce((s, v) => s + (v.inventory?.localStock ?? 0), 0);
                const isSelected = selectedIds.includes(p.id);
                return (
                  <tr
                    key={p.id}
                    className={isSelected ? "bg-[#fdfaf8] hover:bg-[#f7f0ec]" : "hover:bg-[#f7f4ef]"}
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.title}`}
                        checked={isSelected}
                        onChange={() => toggleSelectOne(p.id)}
                        className="h-4 w-4 cursor-pointer accent-[#a83823]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {p.images[0]?.url ? (
                          <img
                            src={p.images[0].url}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-12 w-10 shrink-0 border border-[#d6cec2] object-cover"
                          />
                        ) : (
                          <div className="h-12 w-10 shrink-0 border border-[#d6cec2] bg-[#ede8df]" />
                        )}
                        <div className="min-w-0">
                          <p className="font-medium leading-snug">
                            {p.title}{" "}
                            {p.isDemo && (
                              <span className="ml-1 bg-[#f5ebdc] px-1.5 py-0.5 font-mono text-[9px] text-[#7c4f0b]">
                                DEMO
                              </span>
                            )}
                          </p>
                          <p className="font-mono text-[10px] text-[#635a52]">{p.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#635a52]">{p.category.name}</td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">
                      {p.variants.length} ({totalStock} units)
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">
                      {renderPriceRange(p)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => void toggleFlag(p, "isFeatured")}
                          className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            p.isFeatured
                              ? "border-[#a83823] bg-[#a83823] text-white"
                              : "border-[#d6cec2] bg-white text-[#635a52] hover:border-[#161311]"
                          }`}
                        >
                          <Star className="h-2.5 w-2.5" fill={p.isFeatured ? "currentColor" : "none"} /> Featured
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleFlag(p, "isNewArrival")}
                          className={`border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            p.isNewArrival
                              ? "border-[#161311] bg-[#161311] text-[#f7f4ef]"
                              : "border-[#d6cec2] bg-white text-[#635a52] hover:border-[#161311]"
                          }`}
                        >
                          New
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleFlag(p, "isBestseller")}
                          className={`border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            p.isBestseller
                              ? "border-[#6e542e] bg-[#6e542e] text-white"
                              : "border-[#d6cec2] bg-white text-[#635a52] hover:border-[#161311]"
                          }`}
                        >
                          Best
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          p.status === "ACTIVE"
                            ? "bg-[#efeae1] text-[#2b241d]"
                            : p.status === "DRAFT"
                            ? "bg-[#f5ebdc] text-[#7c4f0b]"
                            : "bg-[#ede8df] text-[#635a52]"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="inline-flex items-center gap-1 font-semibold text-[#161311] hover:text-[#a83823]"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      {p.status !== "ACTIVE" && (
                        <button type="button" onClick={() => void toggleStatus(p, "ACTIVE")} className="font-semibold text-[#2b241d] hover:underline">
                          Publish
                        </button>
                      )}
                      {p.status === "ACTIVE" && (
                        <button type="button" onClick={() => void toggleStatus(p, "DRAFT")} className="text-[#635a52] hover:underline">
                          Draft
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

      {/* Edit Product & Per-Variant Pricing Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/80 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingEdit) setEditing(null);
          }}
        >
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-[#161311] bg-[#f7f4ef]">
            <div className="flex items-center justify-between border-b border-[#d6cec2] bg-white px-6 py-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6e542e]">
                  {editing.sku}
                </p>
                <h2 className="text-sm font-bold uppercase tracking-[0.12em]">
                  Edit Product, Variant Prices &amp; Images
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href={`/product/${editing.slug}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-[#6e542e] hover:underline"
                >
                  View Live <ExternalLink className="h-3 w-3" />
                </Link>
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditing(null)}
                  className="border border-[#d6cec2] p-2 hover:border-[#161311]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-semibold uppercase text-[#635a52]">Title</label>
                  <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase text-[#635a52]">Subtitle</label>
                  <input value={editSubtitle} onChange={(e) => setEditSubtitle(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase text-[#635a52]">Category</label>
                  <select value={editCategoryId} onChange={(e) => setEditCategoryId(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-xs">
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase text-[#635a52]">Status</label>
                  <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as typeof editStatus)} className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-xs">
                    <option value="ACTIVE">ACTIVE (Visible on storefront)</option>
                    <option value="DRAFT">DRAFT (Hidden)</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase text-[#635a52]">Size Guide</label>
                  <select value={editSizeGuide} onChange={(e) => setEditSizeGuide(e.target.value as SizeGuideType)} className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-xs">
                    {SIZE_GUIDE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase text-[#635a52]">Compare-At Price ($ optional)</label>
                  <input value={editCompareAt} onChange={(e) => setEditCompareAt(e.target.value)} placeholder="e.g. 199.00" className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 font-mono text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] font-semibold uppercase text-[#635a52]">Description</label>
                    <button
                      type="button"
                      disabled={aiBusy || savingEdit}
                      onClick={() => void generateEditDescription()}
                      className="inline-flex items-center gap-1 border border-[#161311] bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] hover:bg-[#161311] hover:text-[#f7f4ef] disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3 text-[#a83823]" />
                      {aiBusy ? "Writing..." : "Generate with AI"}
                    </button>
                  </div>
                  <textarea rows={3} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-xs" />
                </div>
              </div>

              {/* Placement */}
              <div className="flex flex-wrap items-center gap-5 border border-[#d6cec2] bg-white px-4 py-3 text-xs">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                  Homepage Sections:
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={editFeatured} onChange={(e) => setEditFeatured(e.target.checked)} />
                  Featured (Hero &amp; Capsule)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={editNewArrival} onChange={(e) => setEditNewArrival(e.target.checked)} />
                  New Arrivals
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={editBestseller} onChange={(e) => setEditBestseller(e.target.checked)} />
                  Bestsellers
                </label>
              </div>

              {/* Per-Variant Prices & Stock */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">
                    Per-Variant Prices &amp; Stock ({editing.variants.length})
                  </h3>
                  <div className="flex items-center gap-2">
                    <input
                      value={bulkPriceInput}
                      onChange={(e) => setBulkPriceInput(e.target.value)}
                      placeholder="Flat $"
                      className="w-24 border border-[#b5aa9a] bg-white px-2 py-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const n = Number(bulkPriceInput);
                        if (!Number.isFinite(n) || n <= 0) return;
                        const formatted = n.toFixed(2);
                        setEditVariants((prev) => {
                          const next = { ...prev };
                          for (const v of editing.variants) {
                            next[v.id] = {
                              price: formatted,
                              compareAtPrice: prev[v.id]?.compareAtPrice ?? "",
                              stock: prev[v.id]?.stock ?? String(v.inventory?.localStock ?? 0),
                            };
                          }
                          return next;
                        });
                      }}
                      className="border border-[#161311] bg-white px-3 py-1 text-[10px] font-semibold uppercase hover:bg-[#ede8df]"
                    >
                      Apply Price to All
                    </button>
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto border border-[#d6cec2] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-[#ede8df] font-mono text-[10px] uppercase text-[#635a52]">
                      <tr>
                        <th className="p-2">Variant</th>
                        <th className="p-2">SKU</th>
                        <th className="p-2">Sell Price ($)</th>
                        <th className="p-2">Compare ($)</th>
                        <th className="p-2">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d6cec2]">
                      {editing.variants.map((v) => {
                        const draft = editVariants[v.id] ?? {
                          price: v.price,
                          compareAtPrice: v.compareAtPrice ?? "",
                          stock: String(v.inventory?.localStock ?? 0),
                        };
                        return (
                          <tr key={v.id}>
                            <td className="p-2 font-medium">{v.title}</td>
                            <td className="p-2 font-mono text-[10px] text-[#635a52]">{v.sku}</td>
                            <td className="p-1.5">
                              <input
                                value={draft.price}
                                onChange={(e) =>
                                  setEditVariants((prev) => ({
                                    ...prev,
                                    [v.id]: { ...draft, price: e.target.value },
                                  }))
                                }
                                className="w-24 border border-[#b5aa9a] bg-[#f7f4ef] px-2 py-1 font-mono text-xs font-semibold"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                value={draft.compareAtPrice}
                                placeholder="—"
                                onChange={(e) =>
                                  setEditVariants((prev) => ({
                                    ...prev,
                                    [v.id]: { ...draft, compareAtPrice: e.target.value },
                                  }))
                                }
                                className="w-24 border border-[#d6cec2] bg-[#f7f4ef] px-2 py-1 font-mono text-xs"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="number"
                                min={0}
                                value={draft.stock}
                                onChange={(e) =>
                                  setEditVariants((prev) => ({
                                    ...prev,
                                    [v.id]: { ...draft, stock: e.target.value },
                                  }))
                                }
                                className="w-20 border border-[#b5aa9a] bg-[#f7f4ef] px-2 py-1 font-mono text-xs"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Product Images Manager */}
              <div className="space-y-3 border border-[#d6cec2] bg-white p-4">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">
                  Images &amp; Colour Mapping ({editing.images.length})
                </h3>
                <div className="grid gap-3 sm:grid-cols-4">
                  {editing.images.map((img) => (
                    <div key={img.id} className="border border-[#d6cec2] p-2 text-[10px] space-y-2">
                      <img src={img.url} alt={img.altText} referrerPolicy="no-referrer" className="aspect-[3/4] w-full object-cover bg-[#ede8df]" />
                      <input
                        defaultValue={img.variantColor ?? ""}
                        placeholder="Colour tag (e.g. Black)"
                        onBlur={(e) => {
                          if ((e.target.value || "") !== (img.variantColor ?? "")) {
                            void mutateImage({ updateImage: { id: img.id, variantColor: e.target.value || null } });
                          }
                        }}
                        className="w-full border border-[#d6cec2] px-2 py-1 text-[10px]"
                      />
                      <div className="flex items-center justify-between gap-1">
                        {img.isPrimary ? (
                          <span className="bg-[#efeae1] px-1.5 py-0.5 font-semibold text-[#2b241d]">PRIMARY</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void mutateImage({ setPrimaryImageId: img.id })}
                            className="font-semibold text-[#161311] hover:underline"
                          >
                            Make Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void mutateImage({ deleteImageId: img.id })}
                          className="font-semibold text-[#8b1e24] hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="grid gap-2 pt-2 sm:grid-cols-12">
                  <input
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Add image URL (https://...)"
                    className="border border-[#b5aa9a] px-3 py-1.5 text-xs sm:col-span-6"
                  />
                  <input
                    value={newImageColor}
                    onChange={(e) => setNewImageColor(e.target.value)}
                    placeholder="Colour tag (optional)"
                    className="border border-[#b5aa9a] px-3 py-1.5 text-xs sm:col-span-3"
                  />
                  <button
                    type="button"
                    disabled={!newImageUrl.trim() || savingEdit}
                    onClick={() =>
                      void mutateImage({
                        addImage: {
                          url: newImageUrl.trim(),
                          variantColor: newImageColor.trim() || null,
                        },
                      })
                    }
                    className="bg-[#161311] px-3 py-1.5 text-[10px] font-semibold uppercase text-white sm:col-span-3 disabled:opacity-50"
                  >
                    Add Image
                  </button>
                </div>
              </div>

              {/* Product Videos Manager */}
              <div className="space-y-3 border border-[#d6cec2] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em]">
                    <Video className="h-3.5 w-3.5 text-[#8e6e3f]" />
                    Product Videos ({editing.videos?.length ?? 0})
                  </h3>
                  <button
                    type="button"
                    disabled={syncingVideo || savingEdit}
                    onClick={() => void mutateVideo({ syncSupplierVideo: true }, true)}
                    className="inline-flex items-center gap-1.5 border border-[#161311] bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] hover:bg-[#161311] hover:text-[#f7f4ef] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${syncingVideo ? "animate-spin" : ""}`} />
                    {syncingVideo ? "Checking..." : "Fetch Video from Source"}
                  </button>
                </div>

                {(editing.videos?.length ?? 0) === 0 ? (
                  <p className="text-[11px] font-light text-[#635a52]">
                    No videos attached yet. Click <strong>Fetch Video from Source</strong> to check the listing, or paste a direct HTTPS MP4 URL below. Videos appear right beside images on the product page and can be downloaded for Reels/TikTok.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(editing.videos ?? []).map((vid) => (
                      <div key={vid.id} className="space-y-2 border border-[#d6cec2] bg-[#f7f4ef] p-2.5 text-[10px]">
                        <video
                          src={vid.url}
                          poster={vid.posterUrl ?? undefined}
                          controls
                          playsInline
                          preload="metadata"
                          className="aspect-video w-full bg-[#161311] object-contain"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <span className="border border-[#c9bfae] bg-[#efeae1] px-1.5 py-0.5 font-semibold uppercase text-[#2b241d]">
                              {vid.source === "supplier" ? "SOURCE" : "CUSTOM"}
                            </span>
                            {vid.title && <span className="truncate text-[#2b241d]">{vid.title}</span>}
                          </span>
                          <div className="flex items-center gap-2.5">
                            <a
                              href={vid.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              download
                              className="inline-flex items-center gap-1 font-semibold text-[#161311] hover:underline"
                            >
                              <Download className="h-3 w-3" /> Open / Download
                            </a>
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => void mutateVideo({ deleteVideoId: vid.id })}
                              className="font-semibold text-[#8b1e24] hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid gap-2 pt-2 sm:grid-cols-12">
                  <input
                    value={newVideoUrl}
                    onChange={(e) => setNewVideoUrl(e.target.value)}
                    placeholder="Add MP4 video URL (https://...)"
                    className="border border-[#b5aa9a] px-3 py-1.5 text-xs sm:col-span-5"
                  />
                  <input
                    value={newVideoPoster}
                    onChange={(e) => setNewVideoPoster(e.target.value)}
                    placeholder="Poster image URL (optional)"
                    className="border border-[#b5aa9a] px-3 py-1.5 text-xs sm:col-span-3"
                  />
                  <input
                    value={newVideoTitle}
                    onChange={(e) => setNewVideoTitle(e.target.value)}
                    placeholder="Label (optional)"
                    className="border border-[#b5aa9a] px-3 py-1.5 text-xs sm:col-span-2"
                  />
                  <button
                    type="button"
                    disabled={!newVideoUrl.trim() || savingEdit}
                    onClick={() =>
                      void mutateVideo({
                        addVideo: {
                          url: newVideoUrl.trim(),
                          posterUrl: newVideoPoster.trim() || null,
                          title: newVideoTitle.trim() || null,
                        },
                      })
                    }
                    className="bg-[#161311] px-3 py-1.5 text-[10px] font-semibold uppercase text-white sm:col-span-2 disabled:opacity-50"
                  >
                    Add Video
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-[#d6cec2] bg-white px-6 py-4">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditing(null)}
                className="border border-[#b5aa9a] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void saveEditProduct()}
                className="bg-[#a83823] px-6 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white disabled:opacity-60"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Product Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/75 p-4">
          <div className="w-full max-w-md border border-[#161311] bg-[#f7f4ef] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#d6cec2] pb-3">
              <div className="flex items-center gap-2 text-[#8b1e24]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-[0.12em]">Delete Product</h2>
              </div>
              <button type="button" aria-label="Close confirmation dialog" onClick={() => setPendingDelete(null)} disabled={deleting}>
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
                  {pendingDelete.liveOrderCount === 1 ? "" : "s"} and cannot be deleted. Archive it instead.
                </div>
              ) : pendingDelete.demoOrderCount > 0 ? (
                <div className="border border-[#7c4f0b] bg-[#f5ebdc] p-3 text-[#7c4f0b]">
                  This product appears in <strong>{pendingDelete.demoOrderCount}</strong> demo order
                  {pendingDelete.demoOrderCount === 1 ? "" : "s"}. Deleting it will also remove those demo order item
                  {pendingDelete.demoOrderCount === 1 ? "" : "s"}.
                </div>
              ) : null}
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button type="button" onClick={() => setPendingDelete(null)} disabled={deleting} className="border border-[#b5aa9a] bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em]">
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
                <button type="button" onClick={() => void confirmSingleDelete()} disabled={deleting} className="bg-[#8b1e24] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white disabled:opacity-60">
                  {deleting ? "Deleting..." : "Confirm Delete"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Selected Products Modal */}
      {bulkSelectedDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/75 p-4">
          <div className="w-full max-w-lg border border-[#161311] bg-[#f7f4ef] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#d6cec2] pb-3">
              <div className="flex items-center gap-2 text-[#8b1e24]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-[0.12em]">
                  Delete Selected Products ({selectedProducts.length})
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close bulk delete selected dialog"
                onClick={() => setBulkSelectedDeleteOpen(false)}
                disabled={deleting}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#3f3833]">
              {selectedDeletableProducts.length > 0 ? (
                <p>
                  This will permanently delete <strong>{selectedDeletableProducts.length}</strong> product
                  {selectedDeletableProducts.length === 1 ? "" : "s"}, including all variants, stock records, images, reviews, cart items, and wishlist references.
                </p>
              ) : (
                <div className="border border-[#8b1e24] bg-[#f3e3e4] p-3 text-[#8b1e24]">
                  All selected products are referenced by live customer orders and cannot be deleted. Archive them instead to preserve order history.
                </div>
              )}

              {selectedProducts.length > 0 && (
                <ul className="max-h-36 divide-y divide-[#d6cec2] overflow-y-auto border border-[#d6cec2] bg-white px-3 py-1.5 text-[11px]">
                  {selectedProducts.slice(0, 10).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 py-1">
                      <span className="truncate font-medium">{p.title}</span>
                      {p.liveOrderCount > 0 ? (
                        <span className="shrink-0 font-mono text-[10px] text-[#8b1e24]">SKIP (LIVE ORDER)</span>
                      ) : p.demoOrderCount > 0 ? (
                        <span className="shrink-0 font-mono text-[10px] text-[#7c4f0b]">DEMO ORDER</span>
                      ) : (
                        <span className="shrink-0 font-mono text-[10px] text-[#635a52]">{p.sku}</span>
                      )}
                    </li>
                  ))}
                  {selectedProducts.length > 10 && (
                    <li className="py-1 text-center text-[#635a52]">
                      +{selectedProducts.length - 10} more selected
                    </li>
                  )}
                </ul>
              )}

              {selectedWithDemoOrders.length > 0 && (
                <div className="border border-[#7c4f0b] bg-[#f5ebdc] p-3 text-[#7c4f0b]">
                  <strong>{selectedWithDemoOrders.length}</strong> selected product
                  {selectedWithDemoOrders.length === 1 ? "" : "s"} appear in demo orders. Those demo order items will be cleaned up automatically.
                </div>
              )}

              {selectedLockedProducts.length > 0 && selectedDeletableProducts.length > 0 && (
                <div className="border border-[#2b241d] bg-[#efeae1] p-3 text-[#2b241d]">
                  <strong>Protected:</strong> {selectedLockedProducts.length} product
                  {selectedLockedProducts.length === 1 ? "" : "s"} linked to live customer orders will be skipped safely.
                </div>
              )}
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBulkSelectedDeleteOpen(false)}
                disabled={deleting}
                className="border border-[#b5aa9a] bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                Cancel
              </button>
              {selectedDeletableProducts.length > 0 && (
                <button
                  type="button"
                  onClick={() => void confirmBulkDeleteSelected()}
                  disabled={deleting}
                  className="bg-[#8b1e24] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white disabled:opacity-60"
                >
                  {deleting
                    ? "Deleting..."
                    : `Confirm Delete (${selectedDeletableProducts.length})`}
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
              <button type="button" aria-label="Close bulk delete dialog" onClick={() => setBulkDeleteOpen(false)} disabled={deleting}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#3f3833]">
              <p>
                This will permanently remove <strong>{demoProducts.length}</strong> demo/mockup product
                {demoProducts.length === 1 ? "" : "s"}
                {demoLinkedOrderEstimate > 0 ? " along with any demo-only order items referencing them." : "."}
              </p>
              <div className="border border-[#2b241d] bg-[#efeae1] p-3 text-[#2b241d]">
                <strong>Protected:</strong> All <strong>{liveProducts.length}</strong> custom / AliExpress-imported product
                {liveProducts.length === 1 ? "" : "s"}, live orders, categories, users, and AliExpress OAuth credentials remain untouched.
              </div>
              {demoSupplierProductCount > 0 && (
                <label className="flex cursor-pointer items-start gap-2.5 border border-[#d6cec2] bg-white p-3">
                  <input
                    type="checkbox"
                    checked={includeDemoSupplierProducts}
                    onChange={(e) => setIncludeDemoSupplierProducts(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Also delete <strong>{demoSupplierProductCount}</strong> mock supplier catalog listing
                    {demoSupplierProductCount === 1 ? "" : "s"} from the simulated DEMO supplier.
                  </span>
                </label>
              )}
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button type="button" onClick={() => setBulkDeleteOpen(false)} disabled={deleting} className="border border-[#b5aa9a] bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em]">
                Cancel
              </button>
              <button type="button" onClick={() => void confirmBulkDeleteDemo()} disabled={deleting} className="bg-[#8b1e24] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white disabled:opacity-60">
                {deleting ? "Removing Mockups..." : "Delete All Mockups"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
