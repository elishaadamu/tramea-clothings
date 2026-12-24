"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Eye,
  Monitor,
  Pipette,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  DEFAULT_HERO_BANNER_CONFIG,
  HERO_BG_PRESETS,
  resolveHeroTextTone,
  type HeroBannerConfig,
  type HeroImageAlign,
  type HeroImageFit,
  type HeroTextTone,
} from "@/lib/hero-banner";
import {
  detectDominantBackground,
  hexToRgb,
  removeBackgroundPixels,
  rgbToHex,
  type DetectedBgResult,
  type RgbColor,
} from "@/lib/bg-remover";

interface AdminProductOption {
  id: string;
  sku: string;
  slug: string;
  title: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  category: { name: string };
  images: Array<{ id: string; url: string; altText: string; isPrimary: boolean }>;
}

const MAX_WORKING_DIM = 960;

export default function AdminHeroPage() {
  const [products, setProducts] = useState<AdminProductOption[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Saved/editable hero configuration
  const [config, setConfig] = useState<HeroBannerConfig>(DEFAULT_HERO_BANNER_CONFIG);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);

  // Background removal studio state
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [skipBgRemoval, setSkipBgRemoval] = useState(false);
  const [bgMode, setBgMode] = useState<"edge-flood" | "global">("edge-flood");
  const [primaryBgColor, setPrimaryBgColor] = useState<RgbColor>({ r: 255, g: 255, b: 255 });
  const [extraBgColors, setExtraBgColors] = useState<RgbColor[]>([]);
  const [detected, setDetected] = useState<DetectedBgResult | null>(null);
  const [tolerance, setTolerance] = useState(28);
  const [feather, setFeather] = useState(14);
  const [erode, setErode] = useState(1);
  const [pickTarget, setPickTarget] = useState<"primary" | "extra">("primary");
  const [canvasView, setCanvasView] = useState<"cutout" | "original">("cutout");
  const [showChecker, setShowChecker] = useState(false);
  const [cutoutDataUrl, setCutoutDataUrl] = useState<string | null>(null);
  const [cutoutSizeKb, setCutoutSizeKb] = useState<number | null>(null);
  const [sourceReadyVersion, setSourceReadyVersion] = useState(0);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");

  const sourceDataRef = useRef<ImageData | null>(null);
  const workDimsRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const editorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    void Promise.all([
      fetch("/api/admin/products").then((r) => (r.ok ? r.json() : { products: [] })),
      fetch("/api/admin/hero").then((r) => (r.ok ? r.json() : { config: DEFAULT_HERO_BANNER_CONFIG })),
    ])
      .then(([prodData, heroData]: [{ products?: AdminProductOption[] }, { config?: HeroBannerConfig }]) => {
        const list = (prodData.products ?? []).filter((p) => p.images && p.images.length > 0);
        setProducts(list);
        const saved = heroData.config ?? DEFAULT_HERO_BANNER_CONFIG;
        setConfig(saved);
        if (saved.productId) setSelectedProductId(saved.productId);
        if (saved.sourceImageUrl) setSelectedImageUrl(saved.sourceImageUrl);
        if (saved.processedImageDataUrl) {
          setCutoutDataUrl(saved.processedImageDataUrl);
          setCutoutSizeKb(Math.round((saved.processedImageDataUrl.length * 0.75) / 1024));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const sorted = [...products].sort((a, b) => {
      if (a.status === "ACTIVE" && b.status !== "ACTIVE") return -1;
      if (b.status === "ACTIVE" && a.status !== "ACTIVE") return 1;
      return a.title.localeCompare(b.title);
    });
    if (!q) return sorted.slice(0, 30);
    return sorted
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.name.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [products, productSearch]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  // Load selected product image into an offscreen working canvas (via proxy for cross-origin)
  useEffect(() => {
    if (!selectedImageUrl) return;
    let cancelled = false;
    setImageLoading(true);
    setImageError(null);

    const isSameOrigin =
      selectedImageUrl.startsWith("/") ||
      (typeof window !== "undefined" && selectedImageUrl.startsWith(window.location.origin));
    const loadSrc = isSameOrigin
      ? selectedImageUrl
      : `/api/admin/hero/proxy-image?url=${encodeURIComponent(selectedImageUrl)}`;

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const scale = Math.min(1, MAX_WORKING_DIM / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const off = offscreenCanvasRef.current ?? document.createElement("canvas");
      off.width = w;
      off.height = h;
      offscreenCanvasRef.current = off;
      const ctx = off.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        setImageError("Canvas 2D context is not available in this browser.");
        setImageLoading(false);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      try {
        const data = ctx.getImageData(0, 0, w, h);
        sourceDataRef.current = data;
        workDimsRef.current = { width: w, height: h };
        const result = detectDominantBackground(data.data, w, h);
        setDetected(result);
        setPrimaryBgColor(result.primary);
        setExtraBgColors([]);
        setTolerance(result.suggestedTolerance);
        setSkipBgRemoval(false);
        setSourceReadyVersion((v) => v + 1);
      } catch {
        setImageError("Could not read pixels from this image. Try another product photo.");
      } finally {
        setImageLoading(false);
      }
    };
    img.onerror = () => {
      if (cancelled) return;
      setImageError("Could not load this image for background removal. Try another image.");
      setImageLoading(false);
    };
    img.src = loadSrc;

    return () => {
      cancelled = true;
    };
  }, [selectedImageUrl]);

  // Re-run pixel background removal whenever controls change
  const renderCutout = useCallback(() => {
    const src = sourceDataRef.current;
    const { width, height } = workDimsRef.current;
    const off = offscreenCanvasRef.current;
    const viewCanvas = editorCanvasRef.current;
    if (!src || !off || !width || !height) return;

    const ctx = off.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    if (skipBgRemoval) {
      ctx.putImageData(src, 0, 0);
      if (viewCanvas) {
        viewCanvas.width = width;
        viewCanvas.height = height;
        const vctx = viewCanvas.getContext("2d");
        vctx?.putImageData(src, 0, 0);
      }
      setCutoutDataUrl(null);
      setCutoutSizeKb(null);
      return;
    }

    const targets = [primaryBgColor, ...extraBgColors];
    const processed = removeBackgroundPixels(src.data, width, height, {
      targetColors: targets,
      tolerance,
      feather,
      erode,
      mode: bgMode,
    });
    const outImg = new ImageData(new Uint8ClampedArray(processed), width, height);
    ctx.putImageData(outImg, 0, 0);

    if (viewCanvas) {
      viewCanvas.width = width;
      viewCanvas.height = height;
      const vctx = viewCanvas.getContext("2d");
      if (vctx) {
        vctx.putImageData(canvasView === "original" ? src : outImg, 0, 0);
      }
    }

    let exported = off.toDataURL("image/webp", 0.86);
    if (!exported.startsWith("data:image/webp")) {
      exported = off.toDataURL("image/png");
    }
    setCutoutDataUrl(exported);
    setCutoutSizeKb(Math.round((exported.length * 0.75) / 1024));
  }, [skipBgRemoval, primaryBgColor, extraBgColors, tolerance, feather, erode, bgMode, canvasView]);

  useEffect(() => {
    if (sourceReadyVersion === 0) return;
    const timer = window.setTimeout(renderCutout, 25);
    return () => window.clearTimeout(timer);
  }, [sourceReadyVersion, renderCutout]);

  function handleSelectProduct(p: AdminProductOption) {
    setSelectedProductId(p.id);
    const primary = p.images.find((i) => i.isPrimary) ?? p.images[0];
    if (primary) setSelectedImageUrl(primary.url);
    setConfig((prev) => ({
      ...prev,
      productId: p.id,
      productSlug: p.slug,
      productTitle: p.title,
      sourceImageUrl: primary?.url ?? null,
      secondaryCtaLabel: "View Piece",
      secondaryCtaHref: `/product/${p.slug}`,
    }));
    setMsg(null);
  }

  function handleSelectImage(url: string) {
    setSelectedImageUrl(url);
    setConfig((prev) => ({ ...prev, sourceImageUrl: url }));
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const src = sourceDataRef.current;
    const { width, height } = workDimsRef.current;
    const canvas = editorCanvasRef.current;
    if (!src || !canvas || !width || !height) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * width)));
    const y = Math.max(0, Math.min(height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * height)));
    const idx = (y * width + x) * 4;
    const picked: RgbColor = {
      r: src.data[idx] ?? 255,
      g: src.data[idx + 1] ?? 255,
      b: src.data[idx + 2] ?? 255,
    };
    if (pickTarget === "primary") {
      setPrimaryBgColor(picked);
      setSkipBgRemoval(false);
    } else {
      setExtraBgColors((prev) => (prev.length >= 4 ? [...prev.slice(1), picked] : [...prev, picked]));
      setSkipBgRemoval(false);
    }
    setMsg({
      kind: "ok",
      text: `Sampled ${rgbToHex(picked).toUpperCase()} as ${
        pickTarget === "primary" ? "primary" : "extra"
      } background color to remove.`,
    });
  }

  function handleAutoDetect() {
    if (!detected) return;
    setPrimaryBgColor(detected.primary);
    setExtraBgColors([]);
    setTolerance(detected.suggestedTolerance);
    setFeather(14);
    setErode(1);
    setBgMode("edge-flood");
    setSkipBgRemoval(false);
  }

  async function handleSave(enable: boolean) {
    if (enable && !selectedImageUrl && !cutoutDataUrl) {
      setMsg({ kind: "err", text: "Choose a product and select an image first." });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const payload = {
        ...config,
        enabled: enable,
        productId: selectedProductId,
        sourceImageUrl: selectedImageUrl,
        processedImageDataUrl: skipBgRemoval ? null : cutoutDataUrl,
      };
      const res = await fetch("/api/admin/hero", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { config?: HeroBannerConfig; error?: string };
      if (!res.ok || !data.config) {
        setMsg({ kind: "err", text: data.error ?? "Failed to save hero banner." });
        return;
      }
      setConfig(data.config);
      setMsg({
        kind: "ok",
        text: enable
          ? "Hero banner published live to the storefront homepage."
          : "Saved draft. Storefront is currently using the default split hero.",
      });
    } catch {
      setMsg({ kind: "err", text: "Network error while saving hero banner." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDisable() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/hero", { method: "DELETE" });
      if (res.ok) {
        setConfig((prev) => ({ ...prev, enabled: false }));
        setMsg({
          kind: "ok",
          text: "Custom hero disabled. Storefront reverted to the default split hero.",
        });
      } else {
        setMsg({ kind: "err", text: "Could not disable hero banner." });
      }
    } finally {
      setSaving(false);
    }
  }

  const effectivePreviewImage =
    (!skipBgRemoval && cutoutDataUrl) || selectedImageUrl || config.processedImageDataUrl || config.sourceImageUrl;
  const resolvedTone = resolveHeroTextTone(config.bgColor, config.textTone);
  const isLightText = resolvedTone === "light";

  const alignClass =
    config.imageAlign === "left"
      ? "justify-start"
      : config.imageAlign === "center"
      ? "justify-center"
      : "justify-end";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="bg-[#efeae1] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#2b241d]">
            {config.enabled ? "LIVE ON STOREFRONT" : "USING DEFAULT SPLIT HERO"}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Hero Banner Studio</h1>
          <p className="mt-1 text-xs text-[#635a52]">
            Pick any product photo, remove its background intelligently (with full manual sliders &amp; eyedropper), choose your hero background color, and preview live before publishing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 border border-[#b5aa9a] bg-white px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] hover:border-[#161311]"
          >
            View Storefront <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          {config.enabled && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDisable()}
              className="inline-flex items-center gap-1.5 border border-[#8b1e24] bg-white px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8b1e24] hover:bg-[#8b1e24] hover:text-white disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" /> Revert Default
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="inline-flex items-center gap-1.5 bg-[#a83823] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#8c2d1b] disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {saving ? "Publishing..." : "Publish Hero Banner"}
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`flex items-center justify-between gap-3 border px-4 py-2.5 text-xs ${
            msg.kind === "err"
              ? "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
              : "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} aria-label="Dismiss message">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live Storefront Hero Preview */}
      <div className="space-y-3 border border-[#161311] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#8e6e3f]" />
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">
              Live Hero Preview
            </h2>
          </div>
          <div className="flex items-center gap-1 border border-[#d6cec2] p-0.5 text-[10px] font-semibold uppercase">
            <button
              type="button"
              onClick={() => setPreviewDevice("desktop")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                previewDevice === "desktop" ? "bg-[#161311] text-[#f7f4ef]" : "text-[#635a52]"
              }`}
            >
              <Monitor className="h-3 w-3" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice("mobile")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                previewDevice === "mobile" ? "bg-[#161311] text-[#f7f4ef]" : "text-[#635a52]"
              }`}
            >
              <Smartphone className="h-3 w-3" /> Mobile
            </button>
          </div>
        </div>

        <div className="flex justify-center bg-[#ede8df] p-3 sm:p-5">
          <div
            className={`relative w-full overflow-hidden border border-[#d6cec2] transition-all ${
              previewDevice === "mobile"
                ? "max-w-[390px] min-h-[520px]"
                : "min-h-[420px] sm:min-h-[480px]"
            }`}
            style={{ backgroundColor: config.bgColor }}
          >
            {/* Background Cutout Image */}
            {effectivePreviewImage && (
              <div
                className={`pointer-events-none absolute inset-0 flex ${
                  previewDevice === "mobile" ? "items-start justify-center" : `items-end ${alignClass}`
                }`}
              >
                <img
                  src={effectivePreviewImage}
                  alt={config.productTitle ?? "Hero preview"}
                  referrerPolicy="no-referrer"
                  className={
                    config.imageFit === "cover"
                      ? "h-full w-full object-cover object-top"
                      : previewDevice === "mobile"
                      ? "h-[62%] w-auto max-w-full object-contain object-top"
                      : "h-[96%] w-auto max-w-[64%] object-contain object-bottom"
                  }
                  style={{
                    transform: `translate(${config.imageOffsetX}%, ${config.imageOffsetY}%) scale(${config.imageScale})`,
                    transformOrigin: "center bottom",
                  }}
                />
              </div>
            )}

            {/* Readability Scrim */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: isLightText
                  ? `linear-gradient(${previewDevice === "mobile" ? "to top" : config.imageAlign === "left" ? "to left" : "to right"}, rgba(12,10,9,${Math.max(
                      0.15,
                      config.overlayOpacity / 100 + (previewDevice === "mobile" ? 0.35 : 0.25)
                    )}) 0%, rgba(12,10,9,${config.overlayOpacity / 100}) 55%, rgba(12,10,9,0) 100%)`
                  : `linear-gradient(${previewDevice === "mobile" ? "to top" : config.imageAlign === "left" ? "to left" : "to right"}, rgba(247,244,239,${Math.max(
                      0.15,
                      config.overlayOpacity / 100 + (previewDevice === "mobile" ? 0.45 : 0.3)
                    )}) 0%, rgba(247,244,239,${config.overlayOpacity / 100}) 55%, rgba(247,244,239,0) 100%)`,
              }}
            />

            {/* Foreground Copy */}
            <div
              className={`relative z-10 flex h-full flex-col ${
                previewDevice === "mobile"
                  ? "min-h-[520px] justify-end p-6"
                  : config.imageAlign === "left"
                  ? "min-h-[480px] items-end justify-center p-10 text-right lg:p-14"
                  : config.imageAlign === "center"
                  ? "min-h-[480px] items-center justify-end p-10 text-center lg:p-14"
                  : "min-h-[480px] items-start justify-center p-10 text-left lg:p-14"
              }`}
            >
              <div className={previewDevice === "mobile" ? "w-full" : "max-w-lg"}>
                {config.eyebrow && (
                  <p
                    className={`mb-3 text-[10px] font-medium uppercase tracking-[0.26em] ${
                      isLightText ? "text-[#d6c4a4]" : "text-[#8e6e3f]"
                    }`}
                  >
                    {config.eyebrow}
                  </p>
                )}
                <h3
                  className={`font-serif font-normal leading-[1.08] ${
                    previewDevice === "mobile" ? "text-3xl" : "text-4xl lg:text-5xl"
                  } ${isLightText ? "text-[#fbf9f6]" : "text-[#161311]"}`}
                >
                  {config.headlineBefore}{" "}
                  {config.headlineAccent && (
                    <em className={`italic ${isLightText ? "text-[#e7a592]" : "text-[#a83823]"}`}>
                      {config.headlineAccent}
                    </em>
                  )}{" "}
                  {config.headlineAfter}
                </h3>
                {config.subheadline && (
                  <p
                    className={`mt-4 text-xs font-light leading-relaxed sm:text-sm ${
                      isLightText ? "text-[#e8e1d6]" : "text-[#4f4740]"
                    }`}
                  >
                    {config.subheadline}
                  </p>
                )}
                <div
                  className={`mt-6 flex flex-wrap gap-2.5 ${
                    previewDevice === "mobile"
                      ? "flex-col items-stretch"
                      : config.imageAlign === "left"
                      ? "justify-end"
                      : config.imageAlign === "center"
                      ? "justify-center"
                      : "justify-start"
                  }`}
                >
                  <span
                    className={`inline-block px-6 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.2em] ${
                      isLightText
                        ? "bg-[#a83823] text-[#fbf9f6]"
                        : "bg-[#161311] text-[#fbf9f6]"
                    }`}
                  >
                    {config.primaryCtaLabel || "Shop Collection"}
                  </span>
                  {config.secondaryCtaLabel && (
                    <span
                      className={`inline-block border px-6 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.2em] ${
                        isLightText
                          ? "border-[#f7f4ef]/60 text-[#fbf9f6]"
                          : "border-[#161311]/60 text-[#161311]"
                      }`}
                    >
                      {config.secondaryCtaLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Step 1: Product & Image Picker */}
        <div className="space-y-4 border border-[#d6cec2] bg-white p-5 xl:col-span-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#a83823]">
              Step 1
            </p>
            <h2 className="text-sm font-bold uppercase tracking-[0.1em]">
              Select Product &amp; Image
            </h2>
          </div>

          <div className="flex items-center border border-[#b5aa9a] bg-[#f7f4ef] px-3 py-1.5">
            <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#635a52]" />
            <input
              type="search"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search products by title, SKU, category..."
              className="w-full bg-transparent text-xs focus:outline-none"
            />
          </div>

          {loading ? (
            <p className="py-6 text-center text-xs text-[#635a52]">Loading products...</p>
          ) : (
            <div className="max-h-64 divide-y divide-[#ede8df] overflow-y-auto border border-[#d6cec2]">
              {filteredProducts.map((p) => {
                const active = p.id === selectedProductId;
                const thumb = p.images[0]?.url;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProduct(p)}
                    className={`flex w-full items-center gap-3 p-2.5 text-left text-xs transition ${
                      active ? "bg-[#efeae1] font-semibold" : "hover:bg-[#f7f4ef]"
                    }`}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-12 w-10 shrink-0 border border-[#d6cec2] object-cover"
                      />
                    ) : (
                      <div className="h-12 w-10 shrink-0 bg-[#ede8df]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[#161311]">{p.title}</p>
                      <p className="font-mono text-[10px] font-normal text-[#635a52]">
                        {p.category.name} · {p.images.length} img · {p.status}
                      </p>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[#a83823]" />}
                  </button>
                );
              })}
            </div>
          )}

          {selectedProduct && (
            <div className="space-y-2 border-t border-[#d6cec2] pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#635a52]">
                Images for {selectedProduct.title}
              </p>
              <div className="grid grid-cols-4 gap-2">
                {selectedProduct.images.map((img) => {
                  const chosen = img.url === selectedImageUrl;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => handleSelectImage(img.url)}
                      className={`aspect-[3/4] overflow-hidden border transition ${
                        chosen
                          ? "border-[#a83823] ring-2 ring-[#a83823]"
                          : "border-[#d6cec2] opacity-80 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={img.url}
                        alt={img.altText}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Intelligent Background Removal Studio */}
        <div className="space-y-4 border border-[#d6cec2] bg-white p-5 xl:col-span-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#a83823]">
                Step 2
              </p>
              <h2 className="text-sm font-bold uppercase tracking-[0.1em]">
                Remove Image Background
              </h2>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#635a52]">
              <input
                type="checkbox"
                checked={skipBgRemoval}
                onChange={(e) => setSkipBgRemoval(e.target.checked)}
              />
              Keep Original
            </label>
          </div>

          {/* Interactive Editor Canvas */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase">
            <div className="flex gap-1 border border-[#d6cec2] p-0.5">
              <button
                type="button"
                onClick={() => setCanvasView("cutout")}
                className={`px-2 py-1 ${
                  canvasView === "cutout" ? "bg-[#161311] text-[#f7f4ef]" : "text-[#635a52]"
                }`}
              >
                Cutout
              </button>
              <button
                type="button"
                onClick={() => setCanvasView("original")}
                className={`px-2 py-1 ${
                  canvasView === "original" ? "bg-[#161311] text-[#f7f4ef]" : "text-[#635a52]"
                }`}
              >
                Original
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowChecker((v) => !v)}
              className="border border-[#d6cec2] px-2 py-1 text-[#635a52] hover:border-[#161311]"
            >
              {showChecker ? "Show Hero BG" : "Show Checker"}
            </button>
          </div>

          <div
            className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden border border-[#d6cec2]"
            style={
              showChecker
                ? {
                    backgroundImage:
                      "repeating-conic-gradient(#e6e1d9 0% 25%, #f7f4ef 0% 50%) 50% / 18px 18px",
                  }
                : { backgroundColor: config.bgColor }
            }
          >
            {imageLoading && (
              <p className="absolute inset-0 z-10 flex items-center justify-center bg-[#f7f4ef]/85 text-xs text-[#161311]">
                Loading image &amp; analyzing edges...
              </p>
            )}
            {imageError && (
              <p className="p-4 text-center text-xs text-[#8b1e24]">{imageError}</p>
            )}
            {!selectedImageUrl && !imageLoading && (
              <p className="p-6 text-center text-xs text-[#a89f96]">
                Select a product on the left to load its image into the cutout tool.
              </p>
            )}
            <canvas
              ref={editorCanvasRef}
              onClick={handleCanvasClick}
              title="Click anywhere on the image to sample a background color"
              className={`max-h-full max-w-full cursor-crosshair object-contain ${
                !selectedImageUrl || imageError ? "hidden" : ""
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#635a52]">
            <span className="inline-flex items-center gap-1">
              <Pipette className="h-3 w-3 text-[#a83823]" />
              Tap image to pick {pickTarget === "primary" ? "primary" : "extra"} BG color
            </span>
            {cutoutSizeKb !== null && !skipBgRemoval && (
              <span className="font-mono text-[10px]">Cutout ~{cutoutSizeKb} KB</span>
            )}
          </div>

          {/* Detected Palette & Manual Eyedropper Mode */}
          <div className="space-y-3 border-t border-[#d6cec2] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                Removal Target Color
              </span>
              <button
                type="button"
                disabled={!detected}
                onClick={handleAutoDetect}
                className="inline-flex items-center gap-1 border border-[#161311] px-2 py-0.5 text-[10px] font-semibold uppercase hover:bg-[#161311] hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="h-2.5 w-2.5" /> Auto-Detect BG
              </button>
            </div>

            {detected && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-[#635a52]">Suggested:</span>
                {detected.palette.map((item) => (
                  <button
                    key={item.hex}
                    type="button"
                    title={`${item.hex.toUpperCase()} (${Math.round(item.share * 100)}% of border)`}
                    onClick={() => {
                      setPrimaryBgColor(item.color);
                      setSkipBgRemoval(false);
                    }}
                    className={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] ${
                      rgbToHex(primaryBgColor) === item.hex
                        ? "border-[#a83823] ring-1 ring-[#a83823]"
                        : "border-[#d6cec2]"
                    }`}
                  >
                    <span
                      className="h-3 w-3 border border-[#b5aa9a]"
                      style={{ backgroundColor: item.hex }}
                    />
                    {item.hex.toUpperCase()}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase">
              <button
                type="button"
                onClick={() => setPickTarget("primary")}
                className={`border px-2.5 py-1 ${
                  pickTarget === "primary"
                    ? "border-[#161311] bg-[#161311] text-white"
                    : "border-[#d6cec2] text-[#635a52]"
                }`}
              >
                Set Primary ({rgbToHex(primaryBgColor).toUpperCase()})
              </button>
              <button
                type="button"
                onClick={() => setPickTarget("extra")}
                className={`border px-2.5 py-1 ${
                  pickTarget === "extra"
                    ? "border-[#a83823] bg-[#a83823] text-white"
                    : "border-[#d6cec2] text-[#635a52]"
                }`}
              >
                + Add Extra Spot ({extraBgColors.length}/4)
              </button>
            </div>

            {extraBgColors.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {extraBgColors.map((c, idx) => (
                  <button
                    key={`${rgbToHex(c)}-${idx}`}
                    type="button"
                    onClick={() =>
                      setExtraBgColors((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="inline-flex items-center gap-1 border border-[#d6cec2] bg-[#f7f4ef] px-1.5 py-0.5 font-mono text-[10px]"
                    title="Click to remove this sampled color"
                  >
                    <span
                      className="h-3 w-3 border border-[#b5aa9a]"
                      style={{ backgroundColor: rgbToHex(c) }}
                    />
                    <X className="h-2.5 w-2.5" />
                  </button>
                ))}
              </div>
            )}

            {/* Mode Toggle */}
            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold uppercase">
              <button
                type="button"
                onClick={() => setBgMode("edge-flood")}
                className={`border px-2 py-2 ${
                  bgMode === "edge-flood"
                    ? "border-[#161311] bg-[#efeae1] text-[#161311]"
                    : "border-[#d6cec2] text-[#635a52]"
                }`}
              >
                Smart Edge Flood
              </button>
              <button
                type="button"
                onClick={() => setBgMode("global")}
                className={`border px-2 py-2 ${
                  bgMode === "global"
                    ? "border-[#161311] bg-[#efeae1] text-[#161311]"
                    : "border-[#d6cec2] text-[#635a52]"
                }`}
              >
                Global Color Key
              </button>
            </div>

            {/* Sliders */}
            <div className="space-y-2.5 text-xs">
              <label className="block">
                <div className="flex justify-between text-[11px]">
                  <span>Tolerance / Sensitivity</span>
                  <span className="font-mono">{tolerance}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={110}
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="w-full accent-[#a83823]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px]">
                  <span>Edge Feather / Softness</span>
                  <span className="font-mono">{feather}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={feather}
                  onChange={(e) => setFeather(Number(e.target.value))}
                  className="w-full accent-[#a83823]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px]">
                  <span>Remove White Halo (Erode)</span>
                  <span className="font-mono">{erode}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={erode}
                  onChange={(e) => setErode(Number(e.target.value))}
                  className="w-full accent-[#a83823]"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Step 3: Background Color, Positioning & Hero Copy */}
        <div className="space-y-5 border border-[#d6cec2] bg-white p-5 xl:col-span-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#a83823]">
              Step 3
            </p>
            <h2 className="text-sm font-bold uppercase tracking-[0.1em]">
              Hero Background &amp; Copy
            </h2>
          </div>

          {/* Background Color Presets + Custom Picker */}
          <div className="space-y-2.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#635a52]">
              Hero Background Color
            </label>
            <div className="flex flex-wrap gap-1.5">
              {HERO_BG_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, bgColor: preset.hex }))}
                  className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[10px] font-medium ${
                    config.bgColor.toLowerCase() === preset.hex
                      ? "border-[#a83823] ring-1 ring-[#a83823]"
                      : "border-[#d6cec2]"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 border border-[#b5aa9a]"
                    style={{ backgroundColor: preset.hex }}
                  />
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={hexToRgb(config.bgColor) ? config.bgColor : "#161311"}
                onChange={(e) => setConfig((prev) => ({ ...prev, bgColor: e.target.value }))}
                aria-label="Custom hero background color"
                className="h-9 w-12 cursor-pointer border border-[#b5aa9a] bg-white p-0.5"
              />
              <input
                value={config.bgColor}
                onChange={(e) => setConfig((prev) => ({ ...prev, bgColor: e.target.value }))}
                placeholder="#161311"
                className="flex-1 border border-[#b5aa9a] px-3 py-1.5 font-mono text-xs"
              />
            </div>
          </div>

          {/* Placement & Contrast */}
          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Align</span>
              <select
                value={config.imageAlign}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, imageAlign: e.target.value as HeroImageAlign }))
                }
                className="mt-1 w-full border border-[#b5aa9a] bg-white px-2 py-1.5 text-xs"
              >
                <option value="right">Right</option>
                <option value="center">Center</option>
                <option value="left">Left</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Fit</span>
              <select
                value={config.imageFit}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, imageFit: e.target.value as HeroImageFit }))
                }
                className="mt-1 w-full border border-[#b5aa9a] bg-white px-2 py-1.5 text-xs"
              >
                <option value="contain">Contain</option>
                <option value="cover">Cover</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Text</span>
              <select
                value={config.textTone}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, textTone: e.target.value as HeroTextTone }))
                }
                className="mt-1 w-full border border-[#b5aa9a] bg-white px-2 py-1.5 text-xs"
              >
                <option value="auto">Auto</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
          </div>

          <div className="space-y-2 text-xs">
            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Image Scale</span>
                <span className="font-mono">{Math.round(config.imageScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={75}
                max={145}
                value={Math.round(config.imageScale * 100)}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, imageScale: Number(e.target.value) / 100 }))
                }
                className="w-full accent-[#a83823]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <div className="flex justify-between text-[11px]">
                  <span>Shift X</span>
                  <span className="font-mono">{config.imageOffsetX}%</span>
                </div>
                <input
                  type="range"
                  min={-35}
                  max={35}
                  value={config.imageOffsetX}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, imageOffsetX: Number(e.target.value) }))
                  }
                  className="w-full accent-[#a83823]"
                />
              </label>
              <label className="block">
                <div className="flex justify-between text-[11px]">
                  <span>Shift Y</span>
                  <span className="font-mono">{config.imageOffsetY}%</span>
                </div>
                <input
                  type="range"
                  min={-25}
                  max={25}
                  value={config.imageOffsetY}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, imageOffsetY: Number(e.target.value) }))
                  }
                  className="w-full accent-[#a83823]"
                />
              </label>
            </div>
            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Readability Scrim</span>
                <span className="font-mono">{config.overlayOpacity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={75}
                value={config.overlayOpacity}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, overlayOpacity: Number(e.target.value) }))
                }
                className="w-full accent-[#a83823]"
              />
            </label>
          </div>

          {/* Copy Controls */}
          <div className="space-y-2.5 border-t border-[#d6cec2] pt-3 text-xs">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Eyebrow</span>
              <input
                value={config.eyebrow}
                onChange={(e) => setConfig((prev) => ({ ...prev, eyebrow: e.target.value }))}
                className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Headline</span>
              <input
                value={config.headlineBefore}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, headlineBefore: e.target.value }))
                }
                className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">
                  Accent Word
                </span>
                <input
                  value={config.headlineAccent}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, headlineAccent: e.target.value }))
                  }
                  className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">After</span>
                <input
                  value={config.headlineAfter}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, headlineAfter: e.target.value }))
                  }
                  className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">
                Subheadline
              </span>
              <textarea
                rows={2}
                value={config.subheadline}
                onChange={(e) => setConfig((prev) => ({ ...prev, subheadline: e.target.value }))}
                className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">
                  Primary Button
                </span>
                <input
                  value={config.primaryCtaLabel}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, primaryCtaLabel: e.target.value }))
                  }
                  className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">
                  Primary Link
                </span>
                <input
                  value={config.primaryCtaHref}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, primaryCtaHref: e.target.value }))
                  }
                  className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5 font-mono text-[11px]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">
                  Secondary Button
                </span>
                <input
                  value={config.secondaryCtaLabel}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, secondaryCtaLabel: e.target.value }))
                  }
                  className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">
                  Secondary Link
                </span>
                <input
                  value={config.secondaryCtaHref}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, secondaryCtaHref: e.target.value }))
                  }
                  className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5 font-mono text-[11px]"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(false)}
              className="flex-1 border border-[#161311] bg-white px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-[#ede8df] disabled:opacity-60"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="flex-1 bg-[#a83823] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#8c2d1b] disabled:opacity-60"
            >
              {saving ? "Publishing..." : "Publish Live"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
