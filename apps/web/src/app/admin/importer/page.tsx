"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Flame, Search, Sparkles, X } from "lucide-react";
import { formatMoney } from "@tramea/shared";
import { inferSizeGuideType, SIZE_GUIDE_OPTIONS, type SizeGuideType } from "@/lib/size-guide";

interface SupplierRow {
  id: string;
  code: string;
  name: string;
  adapterKey: string;
  isDemo: boolean;
}

interface PreviewVariant {
  externalVariantId: string;
  sku: string;
  attributes: Record<string, string>;
  imageUrl?: string;
  costPrice: string;
  shippingCost?: string;
  stockQuantity: number;
  suggestedPrice?: string;
  estimatedProfit?: string;
  marginPercent?: string;
}

interface PreviewProduct {
  externalProductId: string;
  sourceUrl: string;
  title: string;
  subtitle?: string;
  description: string;
  categoryHint: string;
  images: string[];
  baseCost: string;
  shippingCost: string;
  rating?: string;
  reviewCount?: number;
  orderCount?: number;
  variants: PreviewVariant[];
}

const QUICK_SEARCH_PRESETS = [
  { label: "Women's Dresses", query: "women silk midi dress" },
  { label: "Lingerie & Silk", query: "women silk lace bralette set" },
  { label: "Virgin Hair & Wigs", query: "hd lace front human hair wig" },
  { label: "Jewelry", query: "minimalist gold hoop earrings cuff necklace" },
  { label: "Accessories & Scarves", query: "silk scarf hair claw acetate clip" },
] as const;

const DEFAULT_CATEGORIES = [
  { slug: "womens-clothing", name: "Women's Clothing" },
  { slug: "lingerie-underwear", name: "Lingerie & Intimates" },
  { slug: "hair-extensions", name: "Hair Extensions & Wigs" },
  { slug: "jewelry", name: "Jewelry" },
  { slug: "accessories", name: "Fashion & Hair Accessories" },
] as const;

export default function AdminImporterPage() {
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [categories, setCategories] = useState<Array<{ slug: string; name: string }>>([
    ...DEFAULT_CATEGORIES,
  ]);
  const [supplierId, setSupplierId] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchPageSize, setSearchPageSize] = useState(40);
  const [searchSort, setSearchSort] = useState("default");
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [activeMode, setActiveMode] = useState<"search" | "hot">("search");
  const [activeFeedName, setActiveFeedName] = useState<string | undefined>(undefined);
  const [searchDebug, setSearchDebug] = useState<{
    querySent: string;
    sortSent: string;
    rawKeys: string[];
    rawSnippet?: string;
    firstId: string | null;
  } | null>(null);
  const [searchResults, setSearchResults] = useState<PreviewProduct[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkPublishNow, setBulkPublishNow] = useState(true);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkItems, setBulkItems] = useState<
    Array<{
      externalProductId: string;
      title: string;
      status: "QUEUED" | "IMPORTING" | "IMPORTED" | "SKIPPED" | "FAILED";
      aiStatus?: "IDLE" | "WRITING" | "DONE" | "SKIPPED" | "FAILED";
      slug?: string;
      note?: string;
    }>
  >([]);
  const [availableFeeds, setAvailableFeeds] = useState<string[]>([]);
  const [resultsLabel, setResultsLabel] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewProduct | null>(null);
  const [hasVariablePricing, setHasVariablePricing] = useState(false);
  const [pricingRuleName, setPricingRuleName] = useState<string>("");
  const [activeThumbIdx, setActiveThumbIdx] = useState(0);
  const [stagedId, setStagedId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPrice, setEditPrice] = useState("149.99");
  const [variantPrices, setVariantPrices] = useState<Record<string, string>>({});
  const [editCategory, setEditCategory] = useState("womens-clothing");
  const [editSizeGuide, setEditSizeGuide] = useState<SizeGuideType>("APPAREL");
  const [flagFeatured, setFlagFeatured] = useState(false);
  const [flagNewArrival, setFlagNewArrival] = useState(true);
  const [flagBestseller, setFlagBestseller] = useState(false);
  const [modalMsg, setModalMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [publishedLink, setPublishedLink] = useState<{ slug: string; sku: string; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  // Page-level feedback banner
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string; slug?: string } | null>(null);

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
    void fetch("/api/admin/categories-list")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { categories?: Array<{ slug: string; name: string }> } | null) => {
        if (d?.categories && d.categories.length > 0) {
          setCategories(d.categories.map((c) => ({ slug: c.slug, name: c.name })));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) {
        setModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, busy]);

  const galleryImages = useMemo(() => {
    if (!preview) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const url of preview.images) {
      if (url && !seen.has(url)) {
        seen.add(url);
        out.push(url);
      }
    }
    for (const v of preview.variants) {
      if (v.imageUrl && !seen.has(v.imageUrl)) {
        seen.add(v.imageUrl);
        out.push(v.imageUrl);
      }
    }
    return out;
  }, [preview]);

  const priceSummary = useMemo(() => {
    if (!preview || preview.variants.length === 0) return null;
    const costs = preview.variants.map((v) => Number(v.costPrice)).filter((n) => Number.isFinite(n));
    const sells = preview.variants
      .map((v) => Number(variantPrices[v.externalVariantId] ?? v.suggestedPrice ?? editPrice))
      .filter((n) => Number.isFinite(n) && n > 0);
    return {
      minCost: costs.length ? Math.min(...costs) : 0,
      maxCost: costs.length ? Math.max(...costs) : 0,
      minSell: sells.length ? Math.min(...sells) : 0,
      maxSell: sells.length ? Math.max(...sells) : 0,
    };
  }, [preview, variantPrices, editPrice]);

  async function handlePreview(urlOverride?: string) {
    const targetUrl = (urlOverride ?? sourceUrl).trim();
    if (!targetUrl) {
      setMsg({ kind: "err", text: "Paste a product URL or numeric AliExpress ID first." });
      return;
    }
    setBusy(true);
    setMsg(null);
    setModalMsg(null);
    setStagedId(null);
    setPublishedLink(null);
    setPreview(null);
    setActiveThumbIdx(0);
    setFlagFeatured(false);
    setFlagNewArrival(true);
    setFlagBestseller(false);
    setModalOpen(true);

    try {
      const res = await fetch("/api/admin/importer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "preview", supplierId, sourceUrl: targetUrl }),
      });
      const data = (await res.json()) as {
        preview?: PreviewProduct;
        hasVariablePricing?: boolean;
        pricingRuleName?: string;
        error?: string;
      };
      if (!res.ok || !data.preview) {
        setModalMsg({ kind: "err", text: data.error ?? "Preview failed" });
        return;
      }
      setPreview(data.preview);
      setHasVariablePricing(Boolean(data.hasVariablePricing));
      setPricingRuleName(data.pricingRuleName ?? "Miterline Pricing Rule");
      setEditTitle(data.preview.title);
      setEditDescription(data.preview.description);
      const nextCat = data.preview.categoryHint ?? "womens-clothing";
      setEditCategory(nextCat);
      const variantSizes = data.preview.variants
        .map((v) => v.attributes.length ?? v.attributes.size ?? "")
        .filter(Boolean);
      setEditSizeGuide(inferSizeGuideType(nextCat, data.preview.title, variantSizes));

      const perVariantMap: Record<string, string> = {};
      for (const v of data.preview.variants) {
        const landed = Number(v.costPrice) + Number(v.shippingCost ?? data.preview.shippingCost ?? 0);
        const fallbackSell = landed > 0 ? `${Math.floor(Math.max(landed * 2.4, landed + 16))}.99` : "49.99";
        perVariantMap[v.externalVariantId] = v.suggestedPrice ?? fallbackSell;
      }
      setVariantPrices(perVariantMap);

      const numericSells = Object.values(perVariantMap).map(Number).filter((n) => Number.isFinite(n) && n > 0);
      setEditPrice(numericSells.length > 0 ? Math.min(...numericSells).toFixed(2) : "49.99");
    } finally {
      setBusy(false);
    }
  }

  function applyFlatPriceToAll() {
    if (!preview) return;
    const num = Number(editPrice);
    if (!Number.isFinite(num) || num <= 0) return;
    const formatted = num.toFixed(2);
    const next: Record<string, string> = {};
    for (const v of preview.variants) {
      next[v.externalVariantId] = formatted;
    }
    setVariantPrices(next);
  }

  function resetToAliExpressSuggested() {
    if (!preview) return;
    const next: Record<string, string> = {};
    for (const v of preview.variants) {
      next[v.externalVariantId] = v.suggestedPrice ?? editPrice;
    }
    setVariantPrices(next);
  }

  async function generateAiDescription() {
    if (!preview) return;
    setAiBusy(true);
    setModalMsg(null);
    try {
      const res = await fetch("/api/admin/ai/description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle || preview.title,
          category: editCategory,
          existingDescription: editDescription,
          variants: preview.variants
            .slice(0, 12)
            .map((v) => Object.values(v.attributes).filter(Boolean).join(" / ")),
        }),
      });
      const data = (await res.json()) as {
        description?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.description) {
        setModalMsg({ kind: "err", text: data.error ?? "AI description generation failed." });
        return;
      }
      setEditDescription(data.description);
      setModalMsg({
        kind: "ok",
        text: `Generated description with ${data.model ?? "gemini-3.5-flash-lite"}. Review before publishing.`,
      });
    } finally {
      setAiBusy(false);
    }
  }

  async function stageCurrentProduct(): Promise<string | null> {
    if (!preview) return null;
    if (stagedId) return stagedId;
    const res = await fetch("/api/admin/importer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "stage", supplierId, sourceUrl: preview.sourceUrl }),
    });
    const data = (await res.json()) as { staged?: { id: string }; error?: string };
    if (!res.ok || !data.staged) {
      setModalMsg({ kind: "err", text: data.error ?? "Stage failed" });
      return null;
    }
    setStagedId(data.staged.id);
    return data.staged.id;
  }

  async function handleStageOnly() {
    setBusy(true);
    setModalMsg(null);
    try {
      const id = await stageCurrentProduct();
      if (id) {
        setModalMsg({
          kind: "ok",
          text: "Staged into Supplier Catalogue. You can now save as Draft or Publish to Storefront.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish(publishNow: boolean) {
    if (!preview) return;
    setBusy(true);
    setModalMsg(null);
    try {
      const activeStagedId = await stageCurrentProduct();
      if (!activeStagedId) return;

      const res = await fetch("/api/admin/importer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "publish",
          supplierProductId: activeStagedId,
          title: editTitle,
          description: editDescription,
          retailPrice: editPrice,
          variantPrices,
          categorySlug: editCategory,
          sizeGuideType: editSizeGuide,
          isFeatured: flagFeatured,
          isNewArrival: flagNewArrival,
          isBestseller: flagBestseller,
          publishNow,
        }),
      });
      const data = (await res.json()) as {
        product?: { sku: string; slug: string; status: string };
        error?: string;
      };
      if (!res.ok || !data.product) {
        setModalMsg({ kind: "err", text: data.error ?? "Publish failed" });
        return;
      }
      setPublishedLink({
        slug: data.product.slug,
        sku: data.product.sku,
        status: data.product.status,
      });
      setModalMsg({
        kind: "ok",
        text: `${publishNow ? "Published live" : "Saved as Draft"}: ${data.product.sku} with individual variant prices & colour images.`,
      });
      setMsg({
        kind: "ok",
        text: `${publishNow ? "Published" : "Draft created"}: "${editTitle}" (${data.product.sku}).`,
        slug: publishNow ? data.product.slug : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  async function runSearch(queryOverride?: string, page = 1, append = false, sortOverride?: string) {
    const q = (queryOverride ?? searchQuery).trim();
    const effectiveSort = sortOverride ?? searchSort;
    if (queryOverride !== undefined) setSearchQuery(q);
    if (!append) {
      setSearchResults([]);
      setSearchDebug(null);
    }
    setActiveMode("search");
    setActiveFeedName(undefined);
    if (!append) setSelectedIds([]);
    setSearching(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/importer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "search",
          supplierId,
          query: q,
          page,
          limit: searchPageSize,
          sortBy: effectiveSort === "default" ? undefined : effectiveSort,
        }),
      });
      const data = (await res.json()) as {
        results?: PreviewProduct[];
        totalCount?: number | null;
        page?: number;
        hasMore?: boolean;
        debug?: {
          querySent: string;
          sortSent: string;
          rawKeys: string[];
          rawSnippet?: string;
          firstId: string | null;
        };
        error?: string;
      };
      if (!res.ok) {
        setMsg({ kind: "err", text: data.error ?? "Search failed" });
        return;
      }
      const incoming = data.results ?? [];
      setCurrentPage(data.page ?? page);
      setTotalCount(data.totalCount ?? null);
      setHasMore(Boolean(data.hasMore));
      if (data.debug) setSearchDebug(data.debug);
      setSearchResults((prev) => {
        if (!append) return incoming;
        const seen = new Set(prev.map((p) => p.externalProductId));
        return [...prev, ...incoming.filter((p) => !seen.has(p.externalProductId))];
      });
      setResultsLabel(q ? `Search results for "${q}"` : "Catalog results");
      if (incoming.length === 0 && !append) {
        setMsg({ kind: "err", text: `No products matched "${q || "your search"}".` });
      }
    } finally {
      setSearching(false);
    }
  }

  async function handleHotSales(feedName?: string, page = 1, append = false) {
    if (!append) {
      setSearchResults([]);
      setSearchDebug(null);
    }
    setActiveMode("hot");
    setActiveFeedName(feedName);
    if (!append) setSelectedIds([]);
    setSearching(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/importer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "hot",
          supplierId,
          ...(feedName ? { feedName } : {}),
          page,
          limit: searchPageSize,
          sort: "volumeDesc",
        }),
      });
      const data = (await res.json()) as {
        results?: PreviewProduct[];
        feedName?: string;
        page?: number;
        hasMore?: boolean;
        availableFeeds?: string[];
        rawSnippet?: string;
        error?: string;
      };
      if (!res.ok) {
        setMsg({ kind: "err", text: data.error ?? "Hot sales feed failed" });
        return;
      }
      if (Array.isArray(data.availableFeeds) && data.availableFeeds.length > 0) {
        setAvailableFeeds(data.availableFeeds);
      }
      const incoming = data.results ?? [];
      setCurrentPage(data.page ?? page);
      setTotalCount(null);
      setHasMore(Boolean(data.hasMore));
      setSearchResults((prev) => {
        if (!append) return incoming;
        const seen = new Set(prev.map((p) => p.externalProductId));
        return [...prev, ...incoming.filter((p) => !seen.has(p.externalProductId))];
      });
      setResultsLabel(`Hot Sales · ${data.feedName ?? feedName ?? "DS bestseller"}`);
      if (incoming.length === 0 && !append) {
        const feedHint =
          data.availableFeeds && data.availableFeeds.length > 0
            ? ` Available feeds: ${data.availableFeeds.slice(0, 6).join(", ")}.`
            : "";
        const rawHint = data.rawSnippet ? ` | raw=${data.rawSnippet}` : "";
        setMsg({
          kind: "err",
          text: `Feed "${data.feedName ?? feedName ?? "DS bestseller"}" returned 0 items.${feedHint}${rawHint}`,
        });
      }
    } finally {
      setSearching(false);
    }
  }

  function resolveImportSourceUrl(item: PreviewProduct): string {
    if (isAliExpress && /^\d{6,}$/.test(item.externalProductId)) {
      return `https://www.aliexpress.com/item/${item.externalProductId}.html`;
    }
    return item.sourceUrl;
  }

  function toggleSelect(externalId: string) {
    if (selectedIds.includes(externalId)) {
      setSelectedIds((prev) => prev.filter((id) => id !== externalId));
      return;
    }
    if (selectedIds.length >= 10) {
      setMsg({
        kind: "err",
        text: "Maximum 10 products can be selected per batch. Publish this batch first to select more.",
      });
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(externalId) || prev.length >= 10 ? prev : [...prev, externalId]
    );
  }

  async function runBulkImport() {
    if (bulkRunning || searchResults.length === 0) return;
    const targets =
      selectedIds.length > 0
        ? searchResults.filter((it) => selectedIds.includes(it.externalProductId)).slice(0, 10)
        : searchResults.slice(0, 10);

    if (targets.length === 0) return;

    setBulkRunning(true);
    setMsg(null);
    setBulkItems(
      targets.map((t) => ({
        externalProductId: t.externalProductId,
        title: t.title,
        status: "QUEUED",
        aiStatus: "IDLE",
      }))
    );

    const aiQueue: Array<{
      externalProductId: string;
      productId: string;
      title: string;
      categoryName: string;
      existingDescription: string;
      specs: Record<string, string>;
      variantLabels: string[];
    }> = [];

    const patchItem = (
      extId: string,
      patch: Partial<{
        status: "QUEUED" | "IMPORTING" | "IMPORTED" | "SKIPPED" | "FAILED";
        aiStatus: "IDLE" | "WRITING" | "DONE" | "SKIPPED" | "FAILED";
        slug: string;
        note: string;
      }>
    ) => {
      setBulkItems((prev) =>
        prev.map((row) => (row.externalProductId === extId ? { ...row, ...patch } : row))
      );
    };

    // Kick off non-blocking background Gemini enrichment (max 2 concurrent)
    let activeAiWorkers = 0;
    const aiPromises: Array<Promise<void>> = [];
    const pumpAiQueue = () => {
      while (activeAiWorkers < 2 && aiQueue.length > 0) {
        const job = aiQueue.shift()!;
        activeAiWorkers++;
        patchItem(job.externalProductId, { aiStatus: "WRITING" });
        const p = fetch("/api/admin/ai/description", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: job.productId,
            title: job.title,
            category: job.categoryName,
            existingDescription: job.existingDescription,
            specifications: job.specs,
            variants: job.variantLabels,
            saveToProduct: true,
          }),
        })
          .then(async (r) => {
            if (!r.ok) {
              const d = (await r.json().catch(() => ({}))) as { error?: string };
              patchItem(job.externalProductId, {
                aiStatus: "FAILED",
                note: d.error?.includes("GEMINI_API_KEY")
                  ? "Imported (set GEMINI_API_KEY in Vercel for AI copy)"
                  : "Imported (AI copy skipped)",
              });
              return;
            }
            patchItem(job.externalProductId, { aiStatus: "DONE" });
          })
          .catch(() => {
            patchItem(job.externalProductId, { aiStatus: "FAILED" });
          })
          .finally(() => {
            activeAiWorkers--;
            pumpAiQueue();
          });
        aiPromises.push(p);
      }
    };

    // Process imports one-by-one (fast, resilient, zero serverless timeouts)
    for (const item of targets) {
      patchItem(item.externalProductId, { status: "IMPORTING" });
      try {
        const res = await fetch("/api/admin/importer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "quick-import",
            supplierId,
            sourceUrl: resolveImportSourceUrl(item),
            publishNow: bulkPublishNow,
          }),
        });
        const data = (await res.json()) as {
          skipped?: boolean;
          promotedFromStatus?: string;
          reason?: string;
          error?: string;
          product?: { id: string; slug: string; sku: string };
          needsAiDescription?: boolean;
          categoryName?: string;
          existingDescription?: string;
          specs?: Record<string, string>;
          variantLabels?: string[];
        };
        if (!res.ok) {
          patchItem(item.externalProductId, {
            status: "FAILED",
            note: data.error ?? "Import failed",
          });
          continue;
        }
        if (data.skipped) {
          patchItem(item.externalProductId, {
            status: "SKIPPED",
            slug: data.product?.slug,
            note: data.reason ?? "Already imported",
          });
          continue;
        }
        patchItem(item.externalProductId, {
          status: "IMPORTED",
          slug: data.product?.slug,
          aiStatus: data.needsAiDescription ? "IDLE" : "SKIPPED",
          note: data.promotedFromStatus
            ? `Published existing ${data.promotedFromStatus.toLowerCase()}`
            : data.needsAiDescription
            ? "Queued for AI description"
            : "Has description",
        });
        if (data.needsAiDescription && data.product?.id) {
          aiQueue.push({
            externalProductId: item.externalProductId,
            productId: data.product.id,
            title: item.title,
            categoryName: data.categoryName ?? "",
            existingDescription: data.existingDescription ?? "",
            specs: data.specs ?? {},
            variantLabels: data.variantLabels ?? [],
          });
          pumpAiQueue();
        }
      } catch {
        patchItem(item.externalProductId, {
          status: "FAILED",
          note: "Network error during import",
        });
      }
    }

    setSelectedIds([]);
    setBulkRunning(false);
    // Let background AI calls settle cleanly while keeping the UI responsive
    await Promise.allSettled(aiPromises);
  }

  const activeSupplier = suppliers.find((s) => s.id === supplierId);
  const isAliExpress = activeSupplier?.adapterKey === "aliexpress";

  return (
    <div className="space-y-8">
      <div>
        <span className="bg-[#efeae1] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#2b241d]">
          READ-ONLY LIVE ALIEXPRESS-DROPSHIP &amp; DEMO MOCK SUPPORTED
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Miterline Product Importer</h1>
        <p className="mt-1 text-xs text-[#635a52]">
          Each size, length, or colour variant automatically receives its own selling price calculated directly from AliExpress&apos;s real per-SKU supplier cost — editable inside the modal before publishing.
        </p>
      </div>

      {/* Honest permission scope notice */}
      <div className="border border-[#d6cec2] bg-[#ede8df] p-4 text-xs text-[#3f3833]">
        <strong>API Scope:</strong> Your connected app uses the active{" "}
        <span className="font-mono font-semibold">AliExpress-dropship</span> permission group (text search,{" "}
        <span className="font-mono">DS bestseller</span> hot-sales feed, product details, per-SKU costs, stock &amp; images).{" "}
        <span className="font-mono font-semibold">AE-Affiliate</span> requires a separate permission group and Portals account, so it is not enabled here.
      </div>

      {msg && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border px-4 py-3 text-xs ${
            msg.kind === "ok"
              ? "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
              : "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
          }`}
        >
          <span>{msg.text}</span>
          {msg.slug && (
            <div className="flex items-center gap-3">
              <Link
                href={`/product/${msg.slug}`}
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                View Live Product <ExternalLink className="h-3 w-3" />
              </Link>
              <Link href="/admin/products" className="font-semibold underline">
                Manage Products
              </Link>
            </div>
          )}
        </div>
      )}

      {/* URL Importer */}
      <div className="space-y-4 border border-[#d6cec2] bg-white p-6">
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

      {/* Catalog Search & Hot Sales */}
      <div className="space-y-4 border border-[#d6cec2] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">
            Search &amp; Discover ({isAliExpress ? "Live AliExpress-dropship" : "Mock Catalog"})
          </h2>
          <button
            type="button"
            disabled={searching}
            onClick={() => void handleHotSales()}
            className="inline-flex items-center gap-1.5 bg-[#a83823] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#8c2d1b] disabled:opacity-60"
          >
            <Flame className="h-3.5 w-3.5" /> {searching ? "Loading..." : "Hot Sales / Bestsellers"}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(undefined, 1, false);
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search silk dress, lace wig, satin lingerie, gold cuff..."
            className="min-w-[220px] flex-1 border border-[#b5aa9a] px-3 py-2 text-xs"
          />
          <select
            value={searchSort}
            aria-label="Sort results"
            onChange={(e) => {
              const next = e.target.value;
              setSearchSort(next);
              if (searchResults.length > 0 && activeMode === "search") {
                void runSearch(undefined, 1, false, next);
              }
            }}
            className="border border-[#b5aa9a] bg-white px-2.5 py-2 text-xs"
          >
            <option value="default">Best Match</option>
            <option value="ordersDesc">Most Orders</option>
            <option value="priceAsc">Price: Low to High</option>
            <option value="priceDesc">Price: High to Low</option>
          </select>
          <select
            value={searchPageSize}
            aria-label="Items per page"
            onChange={(e) => setSearchPageSize(Number(e.target.value))}
            className="border border-[#b5aa9a] bg-white px-2.5 py-2 font-mono text-xs"
          >
            <option value={20}>20 / page</option>
            <option value={40}>40 / page</option>
            <option value={50}>50 / page</option>
          </select>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center gap-1.5 border border-[#161311] px-4 py-2 text-xs font-semibold uppercase hover:bg-[#161311] hover:text-[#f7f4ef] disabled:opacity-60"
          >
            <Search className="h-3.5 w-3.5" /> {searching ? "Searching..." : "Search"}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
            Quick Presets:
          </span>
          {QUICK_SEARCH_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={searching}
              onClick={() => void runSearch(preset.query)}
              className="border border-[#d6cec2] bg-[#f7f4ef] px-3 py-1 text-[11px] hover:border-[#161311]"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {availableFeeds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
              AliExpress Feeds:
            </span>
            {availableFeeds.slice(0, 10).map((feed) => (
              <button
                key={feed}
                type="button"
                disabled={searching}
                onClick={() => void handleHotSales(feed)}
                className="border border-[#a83823] bg-white px-2.5 py-1 text-[10px] font-semibold uppercase text-[#a83823] hover:bg-[#a83823] hover:text-white"
              >
                {feed}
              </button>
            ))}
          </div>
        )}

        {resultsLabel && searchResults.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-[11px] text-[#635a52]">
                {resultsLabel} · Showing {searchResults.length}
                {totalCount !== null ? ` of ${totalCount.toLocaleString()}` : ""} items · Page {currentPage}
              </p>

              {/* Batch Import Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bulkPublishNow ? "ACTIVE" : "DRAFT"}
                  onChange={(e) => setBulkPublishNow(e.target.value === "ACTIVE")}
                  disabled={bulkRunning}
                  aria-label="Bulk import status"
                  className="border border-[#b5aa9a] bg-white px-2.5 py-1.5 text-[11px]"
                >
                  <option value="ACTIVE">Publish Live</option>
                  <option value="DRAFT">Save as Draft</option>
                </select>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    disabled={bulkRunning}
                    onClick={() => setSelectedIds([])}
                    className="border border-[#d6cec2] px-2.5 py-1.5 text-[10px] font-semibold uppercase text-[#635a52]"
                  >
                    Clear ({selectedIds.length})
                  </button>
                )}
                <button
                  type="button"
                  disabled={bulkRunning}
                  onClick={() => void runBulkImport()}
                  className="inline-flex items-center gap-1.5 bg-[#a83823] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#8c2d1b] disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {bulkRunning
                    ? bulkPublishNow
                      ? "Publishing..."
                      : "Saving Drafts..."
                    : selectedIds.length > 0
                    ? `${bulkPublishNow ? "Publish" : "Save as Draft"} Selected (${selectedIds.length})`
                    : `${bulkPublishNow ? "Publish" : "Import"} ${Math.min(10, searchResults.length)} Products`}
                </button>
              </div>
            </div>

            {searchDebug && (
              <details className="text-[10px] text-[#635a52]">
                <summary className="cursor-pointer font-mono uppercase hover:text-[#161311]">
                  API Diagnostics
                </summary>
                <div className="mt-1 max-w-xl break-all border border-[#d6cec2] bg-[#f7f4ef] p-2 font-mono">
                  query=&quot;{searchDebug.querySent}&quot; · sort={searchDebug.sortSent} · firstId={searchDebug.firstId ?? "none"} · keys=[{searchDebug.rawKeys.join(",")}]
                  {searchDebug.rawSnippet ? ` · raw=${searchDebug.rawSnippet}` : ""}
                </div>
              </details>
            )}
          </div>
        )}

        {/* Live Bulk Import & Background AI Progress Panel */}
        {bulkItems.length > 0 && (
          <div className="border border-[#161311] bg-[#f7f4ef] p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6cec2] pb-2">
              <p className="font-semibold uppercase tracking-[0.1em]">
                Batch Import Progress ·{" "}
                <span className="font-mono text-[#2b241d]">
                  {bulkItems.filter((i) => i.status === "IMPORTED").length} imported
                </span>
                {bulkItems.some((i) => i.status === "SKIPPED") && (
                  <span className="ml-2 font-mono text-[#7c4f0b]">
                    {bulkItems.filter((i) => i.status === "SKIPPED").length} skipped
                  </span>
                )}
                {bulkItems.some((i) => i.status === "FAILED") && (
                  <span className="ml-2 font-mono text-[#8b1e24]">
                    {bulkItems.filter((i) => i.status === "FAILED").length} failed
                  </span>
                )}
                {bulkItems.some((i) => i.aiStatus === "WRITING") && (
                  <span className="ml-2 font-mono text-[#a83823]">
                    AI writing {bulkItems.filter((i) => i.aiStatus === "WRITING").length}...
                  </span>
                )}
                {bulkItems.some((i) => i.aiStatus === "DONE") && (
                  <span className="ml-2 font-mono text-[#2b241d]">
                    {bulkItems.filter((i) => i.aiStatus === "DONE").length} AI descriptions ready
                  </span>
                )}
              </p>
              {!bulkRunning && !bulkItems.some((i) => i.aiStatus === "WRITING") && (
                <button
                  type="button"
                  onClick={() => setBulkItems([])}
                  className="text-[10px] font-semibold uppercase text-[#635a52] underline"
                >
                  Dismiss
                </button>
              )}
            </div>
            <ul className="max-h-56 divide-y divide-[#d6cec2] overflow-y-auto">
              {bulkItems.map((row) => (
                <li key={row.externalProductId} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <span className="max-w-md truncate font-medium">{row.title}</span>
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    <span
                      className={`px-1.5 py-0.5 uppercase ${
                        row.status === "IMPORTED"
                          ? "bg-[#efeae1] text-[#2b241d]"
                          : row.status === "IMPORTING"
                          ? "bg-[#161311] text-white"
                          : row.status === "SKIPPED"
                          ? "bg-[#f5ebdc] text-[#7c4f0b]"
                          : row.status === "FAILED"
                          ? "bg-[#f3e3e4] text-[#8b1e24]"
                          : "bg-[#ede8df] text-[#635a52]"
                      }`}
                    >
                      {row.status}
                    </span>
                    {row.aiStatus === "WRITING" && (
                      <span className="bg-[#f2e4e0] px-1.5 py-0.5 uppercase text-[#a83823]">
                        AI Writing
                      </span>
                    )}
                    {row.aiStatus === "DONE" && (
                      <span className="bg-[#efeae1] px-1.5 py-0.5 uppercase text-[#2b241d]">
                        AI Copy Ready
                      </span>
                    )}
                    {row.slug && row.status === "IMPORTED" && (
                      <Link href={`/product/${row.slug}`} className="underline text-[#161311]">
                        View
                      </Link>
                    )}
                    {row.note && (row.status !== "IMPORTED" || row.aiStatus === "FAILED") && (
                      <span className="text-[#635a52]">{row.note}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {searchResults.length > 0 && (
          <div className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            {searchResults.map((item) => {
              const isSelected = selectedIds.includes(item.externalProductId);
              return (
              <div
                key={item.externalProductId}
                className={`relative flex flex-col justify-between border p-3 text-xs transition ${
                  isSelected ? "border-[#a83823] bg-[#fdfaf8] ring-1 ring-[#a83823]" : "border-[#d6cec2] bg-[#f7f4ef]"
                }`}
              >
                <label className="absolute left-5 top-5 z-10 inline-flex cursor-pointer items-center bg-white/95 p-1 border border-[#161311]">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(item.externalProductId)}
                    aria-label={`Select ${item.title}`}
                  />
                </label>
                <div>
                  {item.images[0] ? (
                    <img
                      src={item.images[0]}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="aspect-[3/4] w-full bg-[#ede8df] object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[3/4] w-full items-center justify-center bg-[#ede8df] text-[10px] uppercase tracking-[0.14em] text-[#635a52]">
                      No Image
                    </div>
                  )}
                  <p className="mt-2 font-mono text-[10px] text-[#6e542e]">
                    {item.externalProductId}
                    {item.subtitle?.includes("sold") ? ` · ${item.subtitle.split("·")[1]?.trim()}` : ""}
                  </p>
                  <p className="mt-1 line-clamp-2 font-medium">{item.title}</p>
                  <p className="mt-1 font-mono text-[#635a52]">
                    Cost {formatMoney(item.baseCost, "USD")}
                    {Number(item.shippingCost) > 0 ? ` + ${formatMoney(item.shippingCost, "USD")} ship` : ""}
                  </p>
                  {(item.rating || item.orderCount !== undefined || item.reviewCount !== undefined) && (
                    <p className="mt-1 flex flex-wrap gap-x-2 font-mono text-[10px] text-[#6e542e]">
                      {item.rating && <span>Rating: {item.rating}</span>}
                      {item.reviewCount !== undefined && <span>{item.reviewCount.toLocaleString()} reviews</span>}
                      {item.orderCount !== undefined && <span>{item.orderCount.toLocaleString()} orders</span>}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = resolveImportSourceUrl(item);
                    setSourceUrl(target);
                    void handlePreview(target);
                  }}
                  className="mt-3 w-full bg-[#161311] py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#a83823]"
                >
                  Preview &amp; Publish
                </button>
              </div>
              );
            })}
          </div>
        )}

        {/* Pagination / Load More Controls */}
        {searchResults.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d6cec2] pt-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={searching || currentPage <= 1}
                onClick={() =>
                  activeMode === "hot"
                    ? void handleHotSales(activeFeedName, Math.max(1, currentPage - 1), false)
                    : void runSearch(undefined, Math.max(1, currentPage - 1), false)
                }
                className="border border-[#d6cec2] bg-white px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] disabled:opacity-40"
              >
                Prev Page
              </button>
              <span className="font-mono text-xs text-[#635a52]">Page {currentPage}</span>
              <button
                type="button"
                disabled={searching || !hasMore}
                onClick={() =>
                  activeMode === "hot"
                    ? void handleHotSales(activeFeedName, currentPage + 1, false)
                    : void runSearch(undefined, currentPage + 1, false)
                }
                className="border border-[#d6cec2] bg-white px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] disabled:opacity-40"
              >
                Next Page
              </button>
            </div>
            {hasMore && (
              <button
                type="button"
                disabled={searching}
                onClick={() =>
                  activeMode === "hot"
                    ? void handleHotSales(activeFeedName, currentPage + 1, true)
                    : void runSearch(undefined, currentPage + 1, true)
                }
                className="bg-[#161311] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef] hover:bg-[#a83823] disabled:opacity-50"
              >
                {searching ? "Loading More..." : `Load More (+${searchPageSize})`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Sticky Selection Action Bar */}
      {selectedIds.length > 0 && !modalOpen && (
        <div className="sticky bottom-4 z-30 flex flex-wrap items-center justify-between gap-3 border border-[#161311] bg-[#161311] px-5 py-3 text-xs text-[#f7f4ef] shadow-lg">
          <span className="font-medium">
            {selectedIds.length} product{selectedIds.length === 1 ? "" : "s"} marked (max 10 per batch)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkPublishNow ? "ACTIVE" : "DRAFT"}
              onChange={(e) => setBulkPublishNow(e.target.value === "ACTIVE")}
              disabled={bulkRunning}
              aria-label="Marked products status"
              className="border border-[#635a52] bg-[#2b241d] px-2.5 py-1.5 text-[11px] text-[#f7f4ef]"
            >
              <option value="ACTIVE">Publish Live</option>
              <option value="DRAFT">Save as Draft</option>
            </select>
            <button
              type="button"
              disabled={bulkRunning}
              onClick={() => setSelectedIds([])}
              className="border border-[#635a52] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#f7f4ef] hover:border-white disabled:opacity-60"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={bulkRunning}
              onClick={() => void runBulkImport()}
              className="inline-flex items-center gap-1.5 bg-[#a83823] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#8c2d1b] disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {bulkRunning
                ? bulkPublishNow
                  ? "Publishing..."
                  : "Saving Drafts..."
                : `${bulkPublishNow ? "Publish" : "Save as Draft"} Selected (${selectedIds.length})`}
            </button>
          </div>
        </div>
      )}

      {/* Preview / Stage / Publish Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Preview and Publish Product"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setModalOpen(false);
          }}
        >
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-[#161311] bg-[#f7f4ef]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#d6cec2] bg-white px-6 py-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6e542e]">
                  {preview ? `EXT ID: ${preview.externalProductId} · ${pricingRuleName}` : "Loading Listing..."}
                </p>
                <h2 className="text-sm font-bold uppercase tracking-[0.12em]">
                  Preview &amp; Publish to Storefront
                </h2>
              </div>
              <button
                type="button"
                disabled={busy}
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="border border-[#d6cec2] p-2 hover:border-[#161311]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {modalMsg && (
                <div
                  className={`mb-5 flex flex-wrap items-center justify-between gap-2 border px-4 py-3 text-xs ${
                    modalMsg.kind === "ok"
                      ? "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
                      : "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
                  }`}
                >
                  <span>{modalMsg.text}</span>
                  {publishedLink && publishedLink.status === "ACTIVE" && (
                    <Link
                      href={`/product/${publishedLink.slug}`}
                      className="inline-flex items-center gap-1 font-semibold underline"
                    >
                      Open on Storefront <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              )}

              {!preview ? (
                <div className="py-16 text-center text-xs text-[#635a52]">
                  {busy ? "Fetching live images, per-SKU prices, variants, and stock..." : "Could not load preview."}
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Image Gallery */}
                  <div className="space-y-3 lg:col-span-4">
                    {galleryImages[activeThumbIdx] ? (
                      <img
                        src={galleryImages[activeThumbIdx]}
                        alt={preview.title}
                        referrerPolicy="no-referrer"
                        className="aspect-[3/4] w-full border border-[#d6cec2] bg-[#ede8df] object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[3/4] w-full items-center justify-center border border-[#d6cec2] bg-[#ede8df] text-xs uppercase text-[#635a52]">
                        No Image Returned
                      </div>
                    )}
                    {galleryImages.length > 1 && (
                      <div className="grid grid-cols-5 gap-2">
                        {galleryImages.slice(0, 10).map((url, idx) => (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={() => setActiveThumbIdx(idx)}
                            className={`aspect-square overflow-hidden border ${
                              idx === activeThumbIdx ? "border-[#a83823] ring-1 ring-[#a83823]" : "border-[#d6cec2]"
                            }`}
                          >
                            <img src={url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Form & Per-Variant Pricing */}
                  <div className="space-y-4 lg:col-span-8">
                    {priceSummary && (
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="border border-[#d6cec2] bg-white px-3 py-1 font-mono">
                          AliExpress Cost:{" "}
                          {priceSummary.minCost === priceSummary.maxCost
                            ? formatMoney(priceSummary.minCost.toFixed(2), "USD")
                            : `${formatMoney(priceSummary.minCost.toFixed(2), "USD")} – ${formatMoney(priceSummary.maxCost.toFixed(2), "USD")}`}
                        </span>
                        <span className="border border-[#d6cec2] bg-white px-3 py-1 font-mono">
                          Your Price Range:{" "}
                          {priceSummary.minSell === priceSummary.maxSell
                            ? formatMoney(priceSummary.minSell.toFixed(2), "USD")
                            : `${formatMoney(priceSummary.minSell.toFixed(2), "USD")} – ${formatMoney(priceSummary.maxSell.toFixed(2), "USD")}`}
                        </span>
                        <span className="border border-[#d6cec2] bg-white px-3 py-1 font-mono">
                          {preview.variants.length} Variant{preview.variants.length === 1 ? "" : "s"}
                        </span>
                        {preview.rating && (
                          <span className="border border-[#d6cec2] bg-[#f5ebdc] px-3 py-1 font-mono text-[#7c4f0b]">
                            Supplier Rating: {preview.rating}
                          </span>
                        )}
                        {preview.reviewCount !== undefined && (
                          <span className="border border-[#d6cec2] bg-white px-3 py-1 font-mono">
                            {preview.reviewCount.toLocaleString()} Ratings
                          </span>
                        )}
                        {preview.orderCount !== undefined && (
                          <span className="border border-[#d6cec2] bg-white px-3 py-1 font-mono">
                            {preview.orderCount.toLocaleString()} Orders
                          </span>
                        )}
                      </div>
                    )}

                    {hasVariablePricing && (
                      <div className="border border-[#7c4f0b] bg-[#f5ebdc] px-3.5 py-2.5 text-xs text-[#7c4f0b]">
                        <strong>Variable AliExpress pricing detected:</strong> Different sizes/lengths have different supplier costs, so each variant below has its own calculated selling price automatically. You can override any single row before publishing.
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#635a52]">
                        Storefront Title
                      </label>
                      <input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#635a52]">
                          Description
                        </label>
                        <button
                          type="button"
                          disabled={aiBusy || busy}
                          onClick={() => void generateAiDescription()}
                          className="inline-flex items-center gap-1 border border-[#161311] bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#161311] hover:bg-[#161311] hover:text-[#f7f4ef] disabled:opacity-50"
                        >
                          <Sparkles className="h-3 w-3 text-[#a83823]" />
                          {aiBusy ? "Writing..." : "Generate with AI"}
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={editDescription}
                        placeholder="No description provided — click Generate with AI to write TRAMÉA editorial copy."
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-xs leading-relaxed"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#635a52]">
                          Target Category
                        </label>
                        <select
                          value={editCategory}
                          onChange={(e) => {
                            const nextCat = e.target.value;
                            setEditCategory(nextCat);
                            const variantSizes = preview.variants
                              .map((v) => v.attributes.length ?? v.attributes.size ?? "")
                              .filter(Boolean);
                            setEditSizeGuide(inferSizeGuideType(nextCat, editTitle || preview.title, variantSizes));
                          }}
                          className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-sm"
                        >
                          {categories.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#635a52]">
                          Size Guide
                        </label>
                        <select
                          value={editSizeGuide}
                          onChange={(e) => setEditSizeGuide(e.target.value as SizeGuideType)}
                          className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2 text-sm"
                        >
                          {SIZE_GUIDE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#635a52]">
                          Bulk Flat Price Helper (USD)
                        </label>
                        <div className="mt-1 flex gap-2">
                          <input
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                            className="w-full border border-[#b5aa9a] bg-white px-3 py-2 font-mono text-sm"
                          />
                          <button
                            type="button"
                            onClick={applyFlatPriceToAll}
                            className="shrink-0 border border-[#161311] bg-white px-2.5 text-[10px] font-semibold uppercase hover:bg-[#ede8df]"
                          >
                            Apply All
                          </button>
                          <button
                            type="button"
                            onClick={resetToAliExpressSuggested}
                            className="shrink-0 border border-[#d6cec2] bg-white px-2.5 text-[10px] font-semibold uppercase text-[#635a52] hover:border-[#161311]"
                          >
                            Auto (Tiered)
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Homepage Placement Toggles */}
                    <div className="flex flex-wrap items-center gap-4 border border-[#d6cec2] bg-white px-4 py-3 text-xs">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                        Homepage Placement:
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={flagFeatured}
                          onChange={(e) => setFlagFeatured(e.target.checked)}
                        />
                        <span>Featured (Hero &amp; Capsule)</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={flagNewArrival}
                          onChange={(e) => setFlagNewArrival(e.target.checked)}
                        />
                        <span>New Arrival</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={flagBestseller}
                          onChange={(e) => setFlagBestseller(e.target.checked)}
                        />
                        <span>Bestseller</span>
                      </label>
                    </div>

                    {/* Variants & Per-SKU Selling Price Table */}
                    <div className="max-h-60 overflow-y-auto border border-[#d6cec2] bg-white">
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead className="sticky top-0 bg-[#ede8df] text-[#635a52]">
                          <tr>
                            <th className="p-2">Variant</th>
                            <th className="p-2">AE Cost</th>
                            <th className="p-2">Stock</th>
                            <th className="p-2">Sell Price ($)</th>
                            <th className="p-2">Est. Profit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#d6cec2]">
                          {preview.variants.map((v) => {
                            const sellStr = variantPrices[v.externalVariantId] ?? v.suggestedPrice ?? editPrice;
                            const estProfit = Number(sellStr) - Number(v.costPrice) - Number(v.shippingCost ?? 0) - (Number(sellStr) * 0.029 + 0.3);
                            const margin = Number(sellStr) > 0 ? ((estProfit / Number(sellStr)) * 100).toFixed(0) : "0";
                            return (
                              <tr key={v.externalVariantId}>
                                <td className="p-2 font-sans text-xs">
                                  {Object.values(v.attributes).filter(Boolean).join(" / ") || v.sku}
                                </td>
                                <td className="p-2 text-[#635a52]">${v.costPrice}</td>
                                <td className="p-2">{v.stockQuantity}</td>
                                <td className="p-1.5">
                                  <input
                                    value={sellStr}
                                    onChange={(e) =>
                                      setVariantPrices((prev) => ({
                                        ...prev,
                                        [v.externalVariantId]: e.target.value,
                                      }))
                                    }
                                    aria-label={`Selling price for ${v.sku}`}
                                    className="w-24 border border-[#b5aa9a] bg-[#f7f4ef] px-2 py-1 font-mono text-xs font-semibold"
                                  />
                                </td>
                                <td className="p-2 text-[#2b241d] whitespace-nowrap">
                                  ${Number.isFinite(estProfit) ? estProfit.toFixed(2) : "0.00"} ({margin}%)
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d6cec2] bg-white px-6 py-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => setModalOpen(false)}
                className="border border-[#b5aa9a] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                {publishedLink ? "Done" : "Close"}
              </button>

              {preview && !publishedLink && (
                <div className="flex flex-wrap items-center gap-2.5">
                  {!stagedId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStageOnly()}
                      className="border border-[#d6cec2] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52] hover:border-[#161311] hover:text-[#161311] disabled:opacity-60"
                    >
                      Stage Only
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePublish(false)}
                    className="border border-[#161311] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-[#ede8df] disabled:opacity-60"
                  >
                    {busy ? "Saving..." : "Save as Draft"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePublish(true)}
                    className="bg-[#a83823] px-6 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#8c2d1b] disabled:opacity-60"
                  >
                    {busy ? "Publishing..." : "Publish to Storefront"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
