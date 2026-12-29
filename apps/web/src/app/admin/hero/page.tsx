"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Eraser,
  ExternalLink,
  Eye,
  Monitor,
  Paintbrush,
  Pipette,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import {
  DEFAULT_HERO_BANNER_CONFIG,
  HERO_BG_PRESETS,
  resolveHeroTextTone,
  splitMagazineHeadline,
  type HeroBannerConfig,
  type HeroImageAlign,
  type HeroImageFit,
  type HeroTextTone,
} from "@/lib/hero-banner";
import {
  applyBrushStroke,
  detectDominantBackground,
  hexToRgb,
  removeBackgroundPixels,
  rgbToHex,
  type DetectedBgResult,
  type RgbColor,
} from "@/lib/bg-remover";
import { runBrowserAiBackgroundRemoval } from "@/lib/ai-bg-remover";

interface AdminProductOption {
  id: string;
  sku: string;
  slug: string;
  title: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  category: { name: string };
  images: Array<{ id: string; url: string; altText: string; isPrimary: boolean }>;
}

type StudioEngine = "ai" | "color" | "original";
type CanvasTool = "eyedropper" | "restore" | "erase";

const MAX_WORKING_DIM = 1024;

function exportCanvasToDataUrl(canvas: HTMLCanvasElement): string {
  const webp = canvas.toDataURL("image/webp", 0.9);
  if (webp.startsWith("data:image/webp")) return webp;
  return canvas.toDataURL("image/png");
}

export default function AdminHeroPage() {
  const [products, setProducts] = useState<AdminProductOption[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [config, setConfig] = useState<HeroBannerConfig>(DEFAULT_HERO_BANNER_CONFIG);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [isUploadedLocal, setIsUploadedLocal] = useState(false);

  // Studio cutout state
  const [engine, setEngine] = useState<StudioEngine>("ai");
  const [tool, setTool] = useState<CanvasTool>("restore");
  const [brushSize, setBrushSize] = useState(28);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgress, setAiProgress] = useState<{ label: string; percent: number } | null>(null);
  const [cloudAiConfigured, setCloudAiConfigured] = useState(false);

  // Color-key fallback state (default erode = 0 so edges/hair/lace are never eaten!)
  const [bgMode, setBgMode] = useState<"edge-flood" | "global">("edge-flood");
  const [primaryBgColor, setPrimaryBgColor] = useState<RgbColor>({ r: 255, g: 255, b: 255 });
  const [extraBgColors, setExtraBgColors] = useState<RgbColor[]>([]);
  const [detected, setDetected] = useState<DetectedBgResult | null>(null);
  const [tolerance, setTolerance] = useState(20);
  const [feather, setFeather] = useState(8);
  const [erode, setErode] = useState(0);
  const [pickTarget, setPickTarget] = useState<"primary" | "extra">("primary");

  const [canvasView, setCanvasView] = useState<"cutout" | "original">("cutout");
  const [showChecker, setShowChecker] = useState(true);
  const [cutoutDataUrl, setCutoutDataUrl] = useState<string | null>(null);
  const [cutoutSizeKb, setCutoutSizeKb] = useState<number | null>(null);
  const [sourceReadyVersion, setSourceReadyVersion] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceDataRef = useRef<ImageData | null>(null);
  const currentDataRef = useRef<ImageData | null>(null);
  const undoStackRef = useRef<Uint8ClampedArray[]>([]);
  const isDrawingRef = useRef(false);
  const workDimsRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const editorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    void Promise.all([
      fetch("/api/admin/products").then((r) => (r.ok ? r.json() : { products: [] })),
      fetch("/api/admin/hero").then((r) => (r.ok ? r.json() : { config: DEFAULT_HERO_BANNER_CONFIG })),
      fetch("/api/admin/hero/remove-bg").then((r) => (r.ok ? r.json() : { configured: false })),
    ])
      .then(
        ([prodData, heroData, bgInfo]: [
          { products?: AdminProductOption[] },
          { config?: HeroBannerConfig },
          { configured?: boolean },
        ]) => {
          const list = (prodData.products ?? []).filter((p) => p.images && p.images.length > 0);
          setProducts(list);
          setCloudAiConfigured(Boolean(bgInfo.configured));
          const saved = heroData.config ?? DEFAULT_HERO_BANNER_CONFIG;
          setConfig(saved);
          if (saved.productId) setSelectedProductId(saved.productId);
          if (saved.sourceImageUrl) setSelectedImageUrl(saved.sourceImageUrl);
          if (saved.processedImageDataUrl) {
            setCutoutDataUrl(saved.processedImageDataUrl);
            setCutoutSizeKb(Math.round((saved.processedImageDataUrl.length * 0.75) / 1024));
          }
        }
      )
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

  const commitCurrentToCanvasAndPreview = useCallback((showOriginal = false) => {
    const cur = currentDataRef.current;
    const src = sourceDataRef.current;
    const off = offscreenCanvasRef.current;
    const viewCanvas = editorCanvasRef.current;
    const { width, height } = workDimsRef.current;
    if (!cur || !off || !width || !height) return;

    off.width = width;
    off.height = height;
    const octx = off.getContext("2d", { willReadFrequently: true });
    if (!octx) return;
    octx.putImageData(cur, 0, 0);

    if (viewCanvas) {
      viewCanvas.width = width;
      viewCanvas.height = height;
      const vctx = viewCanvas.getContext("2d");
      if (vctx) {
        vctx.putImageData(showOriginal && src ? src : cur, 0, 0);
      }
    }

    const exported = exportCanvasToDataUrl(off);
    setCutoutDataUrl(exported);
    setCutoutSizeKb(Math.round((exported.length * 0.75) / 1024));
  }, []);

  const ingestImageElement = useCallback(
    (img: HTMLImageElement, uploadedLocally: boolean) => {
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
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h);
      sourceDataRef.current = data;
      currentDataRef.current = new ImageData(new Uint8ClampedArray(data.data), w, h);
      undoStackRef.current = [];
      setCanUndo(false);
      workDimsRef.current = { width: w, height: h };

      const result = detectDominantBackground(data.data, w, h);
      setDetected(result);
      setPrimaryBgColor(result.primary);
      setExtraBgColors([]);
      setTolerance(result.suggestedTolerance);
      setErode(0);
      setFeather(8);
      setIsUploadedLocal(uploadedLocally);
      setCanvasView("cutout");
      setSourceReadyVersion((v) => v + 1);
      commitCurrentToCanvasAndPreview(false);
    },
    [commitCurrentToCanvasAndPreview]
  );

  // Load selected product image (via proxy for cross-origin URLs)
  useEffect(() => {
    if (!selectedImageUrl || selectedImageUrl.startsWith("data:")) return;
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
      try {
        ingestImageElement(img, false);
      } catch {
        setImageError("Could not read pixels from this image. Try uploading it directly.");
      } finally {
        setImageLoading(false);
      }
    };
    img.onerror = () => {
      if (cancelled) return;
      setImageError("Could not load this image. Try another photo or upload from your device.");
      setImageLoading(false);
    };
    img.src = loadSrc;

    return () => {
      cancelled = true;
    };
  }, [selectedImageUrl, ingestImageElement]);

  // Run color-key mode automatically when engine === "color"
  const runColorKey = useCallback(() => {
    const src = sourceDataRef.current;
    const { width, height } = workDimsRef.current;
    if (!src || !width || !height) return;

    const processed = removeBackgroundPixels(src.data, width, height, {
      targetColors: [primaryBgColor, ...extraBgColors],
      tolerance,
      feather,
      erode,
      mode: bgMode,
    });
    currentDataRef.current = new ImageData(new Uint8ClampedArray(processed), width, height);
    commitCurrentToCanvasAndPreview(canvasView === "original");
  }, [primaryBgColor, extraBgColors, tolerance, feather, erode, bgMode, canvasView, commitCurrentToCanvasAndPreview]);

  useEffect(() => {
    if (sourceReadyVersion === 0) return;
    if (engine === "original") {
      const src = sourceDataRef.current;
      const { width, height } = workDimsRef.current;
      if (src) {
        currentDataRef.current = new ImageData(new Uint8ClampedArray(src.data), width, height);
        commitCurrentToCanvasAndPreview(false);
      }
      return;
    }
    if (engine === "color") {
      const t = window.setTimeout(runColorKey, 25);
      return () => window.clearTimeout(t);
    }
    // AI mode only refreshes the displayed view (never wipes an AI cutout when toggling view)
    commitCurrentToCanvasAndPreview(canvasView === "original");
  }, [sourceReadyVersion, engine, canvasView, runColorKey, commitCurrentToCanvasAndPreview]);

  // Real AI Subject Cutout (uses optional REMOVE_BG_API_KEY first, else free client ONNX model)
  async function handleRunAiCutout() {
    const src = sourceDataRef.current;
    const off = offscreenCanvasRef.current;
    const { width, height } = workDimsRef.current;
    if (!src || !off || !width || !height || aiBusy) return;

    setAiBusy(true);
    setEngine("ai");
    setCanvasView("cutout");
    setMsg(null);
    setAiProgress({ label: "Preparing clean source image...", percent: 4 });

    try {
      // Snapshot current state for undo
      if (currentDataRef.current) {
        undoStackRef.current = [
          ...undoStackRef.current.slice(-9),
          new Uint8ClampedArray(currentDataRef.current.data),
        ];
        setCanUndo(true);
      }

      // Draw original full pixels onto a temp canvas so AI always sees the un-damaged original!
      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = width;
      tempCanvas.height = height;
      tempCanvas.getContext("2d")?.putImageData(src, 0, 0);

      let resultDataUrl: string | null = null;

      if (cloudAiConfigured) {
        setAiProgress({ label: "Running cloud AI cutout (remove.bg)...", percent: 35 });
        const b64 = tempCanvas.toDataURL("image/png");
        const cloudRes = await fetch("/api/admin/hero/remove-bg", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: b64 }),
        });
        const cloudData = (await cloudRes.json()) as {
          configured?: boolean;
          dataUrl?: string;
          error?: string;
        };
        if (cloudRes.ok && cloudData.dataUrl) {
          resultDataUrl = cloudData.dataUrl;
        }
      }

      if (!resultDataUrl) {
        const blob = await new Promise<Blob>((resolve, reject) => {
          tempCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))), "image/png");
        });
        const outBlob = await runBrowserAiBackgroundRemoval(blob, (p) => setAiProgress(p));
        resultDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Could not read cutout result"));
          reader.readAsDataURL(outBlob);
        });
      }

      const aiImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new window.Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error("Could not decode AI cutout image"));
        im.src = resultDataUrl!;
      });

      const rctx = tempCanvas.getContext("2d", { willReadFrequently: true });
      if (rctx) {
        rctx.clearRect(0, 0, width, height);
        rctx.drawImage(aiImg, 0, 0, width, height);
        const aiData = rctx.getImageData(0, 0, width, height);
        currentDataRef.current = aiData;
        commitCurrentToCanvasAndPreview(false);
        setMsg({
          kind: "ok",
          text: "AI background removal complete! Use the Restore / Erase brush if any tiny edge needs touch-up.",
        });
      }
    } catch (err) {
      setMsg({
        kind: "err",
        text:
          err instanceof Error
            ? `AI cutout failed: ${err.message}. You can retry or switch to Color Key mode.`
            : "AI cutout failed. Try switching to Color Key mode.",
      });
    } finally {
      setAiBusy(false);
      setAiProgress(null);
    }
  }

  function handleUploadLocalImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setMsg({ kind: "err", text: "Choose a JPG, PNG, or WebP image." });
      return;
    }
    setImageLoading(true);
    setImageError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new window.Image();
      img.onload = () => {
        setSelectedImageUrl(dataUrl);
        ingestImageElement(img, true);
        setImageLoading(false);
        setMsg({
          kind: "ok",
          text: "Custom photo loaded. Click AI Remove Background for a clean cutout.",
        });
      };
      img.onerror = () => {
        setImageError("Could not read uploaded image file.");
        setImageLoading(false);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function getCanvasCoords(e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } | null {
    const canvas = editorCanvasRef.current;
    const { width, height } = workDimsRef.current;
    if (!canvas || !width || !height) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * width))),
      y: Math.max(0, Math.min(height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * height))),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const src = sourceDataRef.current;
    const cur = currentDataRef.current;
    const { width, height } = workDimsRef.current;
    if (!src || !cur || !width || !height) return;
    const pos = getCanvasCoords(e);
    if (!pos) return;

    if (tool === "eyedropper") {
      const idx = (pos.y * width + pos.x) * 4;
      const picked: RgbColor = {
        r: src.data[idx] ?? 255,
        g: src.data[idx + 1] ?? 255,
        b: src.data[idx + 2] ?? 255,
      };
      setEngine("color");
      if (pickTarget === "primary") {
        setPrimaryBgColor(picked);
      } else {
        setExtraBgColors((prev) => (prev.length >= 4 ? [...prev.slice(1), picked] : [...prev, picked]));
      }
      setMsg({
        kind: "ok",
        text: `Sampled ${rgbToHex(picked).toUpperCase()} for Color Key removal.`,
      });
      return;
    }

    // Brush stroke start — save undo snapshot
    undoStackRef.current = [...undoStackRef.current.slice(-9), new Uint8ClampedArray(cur.data)];
    setCanUndo(true);
    isDrawingRef.current = true;
    setCanvasView("cutout");
    e.currentTarget.setPointerCapture(e.pointerId);

    const scale = width / Math.max(1, e.currentTarget.getBoundingClientRect().width);
    applyBrushStroke(cur.data, src.data, width, height, pos.x, pos.y, brushSize * scale * 0.5, tool);
    commitCurrentToCanvasAndPreview(false);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current || (tool !== "restore" && tool !== "erase")) return;
    const src = sourceDataRef.current;
    const cur = currentDataRef.current;
    const { width, height } = workDimsRef.current;
    if (!src || !cur || !width || !height) return;
    const pos = getCanvasCoords(e);
    if (!pos) return;
    const scale = width / Math.max(1, e.currentTarget.getBoundingClientRect().width);
    applyBrushStroke(cur.data, src.data, width, height, pos.x, pos.y, brushSize * scale * 0.5, tool);
    // Paint directly for smooth 60fps feedback; export DataURL on pointerUp
    const viewCanvas = editorCanvasRef.current;
    viewCanvas?.getContext("2d")?.putImageData(cur, 0, 0);
  }

  function handlePointerUp() {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    commitCurrentToCanvasAndPreview(false);
  }

  function handleUndo() {
    const prev = undoStackRef.current.pop();
    const { width, height } = workDimsRef.current;
    if (!prev || !width || !height) return;
    currentDataRef.current = new ImageData(new Uint8ClampedArray(prev), width, height);
    setCanUndo(undoStackRef.current.length > 0);
    commitCurrentToCanvasAndPreview(false);
  }

  function handleSelectProduct(p: AdminProductOption) {
    setSelectedProductId(p.id);
    const primary = p.images.find((i) => i.isPrimary) ?? p.images[0];
    if (primary) {
      setIsUploadedLocal(false);
      setSelectedImageUrl(primary.url);
    }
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

  async function handleSave(enable: boolean) {
    if (enable && !selectedImageUrl && !cutoutDataUrl) {
      setMsg({ kind: "err", text: "Choose a product photo or upload an image first." });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const processedToSave =
        engine === "original" && !isUploadedLocal ? null : cutoutDataUrl;
      const sourceToSave = isUploadedLocal ? null : selectedImageUrl;
      const payload = {
        ...config,
        enabled: enable,
        productId: selectedProductId,
        sourceImageUrl: sourceToSave,
        processedImageDataUrl: processedToSave,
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
      }
    } finally {
      setSaving(false);
    }
  }

  const effectivePreviewImage =
    (engine !== "original" || isUploadedLocal ? cutoutDataUrl : null) ||
    selectedImageUrl ||
    config.processedImageDataUrl ||
    config.sourceImageUrl;
  const resolvedTone = resolveHeroTextTone(config.bgColor, config.textTone);
  const isLightText = resolvedTone === "light";
  const isPreviewMobile = previewDevice === "mobile";
  const isHeroCover = config.imageFit === "cover";
  const previewHeadline = splitMagazineHeadline(
    config.headlineBefore,
    config.headlineAccent,
    config.headlineAfter
  );
  const previewSampleProduct = selectedProduct ?? products[0] ?? null;
  const previewSampleThumb = previewSampleProduct?.images[0]?.url ?? null;
  const previewBottomFadeMask: React.CSSProperties = {
    WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 66%, transparent 100%)",
    maskImage: "linear-gradient(to bottom, #000 0%, #000 66%, transparent 100%)",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="border border-[#c9bfae] bg-[#efeae1] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#2b241d]">
            {config.enabled ? "LIVE ON STOREFRONT" : "USING DEFAULT SPLIT HERO"}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Hero Banner Studio</h1>
          <p className="mt-1 text-xs text-[#635a52]">
            Upload any photo or pick a product image, cut out the background cleanly with <strong>AI Subject Segmentation</strong>, refine edges with the <strong>Restore / Erase Brush</strong>, and publish live.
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
              ? "border-[#8b1e24] bg-[#f7f0ef] text-[#8b1e24]"
              : "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} aria-label="Dismiss message">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live Preview (solid scrim card, zero gradients, full uncut framing) */}
      <div className="space-y-3 border border-[#161311] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#8e6e3f]" />
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">Live Hero Preview</h2>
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
            className={`relative w-full overflow-x-clip border border-[#d6cec2] transition-all ${
              isPreviewMobile ? "max-w-[390px]" : ""
            }`}
            style={{ backgroundColor: config.bgColor }}
          >
            {isPreviewMobile ? (
              <div className="flex flex-col items-center px-5 pb-7 pt-6 text-center">
                {config.eyebrow && (
                  <p className={`mb-2 text-[9px] font-medium uppercase tracking-[0.24em] ${isLightText ? "text-[#d6c4a4]" : "text-[#8e6e3f]"}`}>
                    {config.eyebrow}
                  </p>
                )}
                <p className={`font-serif text-5xl font-normal leading-[0.86] ${isLightText ? "text-[#ede2ce]" : "text-[#161311]"}`}>
                  {previewHeadline.leftWord}
                </p>
                {previewHeadline.leftSub && (
                  <p className={`relative z-20 mt-2 text-[9px] font-light uppercase tracking-[0.22em] ${isLightText ? "text-[#c7b9a4]" : "text-[#635a52]"}`}>
                    {previewHeadline.leftSub}
                  </p>
                )}
                {effectivePreviewImage && (
                  <div className="relative z-10 mt-5 flex justify-center" style={previewBottomFadeMask}>
                    {isHeroCover ? (
                      <div className="aspect-[3/4] w-[220px] overflow-hidden rounded-t-full border border-[#3b332c] bg-[#fbf9f6]">
                        <img src={effectivePreviewImage} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" />
                      </div>
                    ) : (
                      <img
                        src={effectivePreviewImage}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="block h-[260px] w-auto object-contain object-top"
                      />
                    )}
                  </div>
                )}
                <p className={`relative z-20 -mt-3 font-serif text-3xl italic leading-[0.95] ${isLightText ? "text-[#e7a592]" : "text-[#a83823]"}`}>
                  {previewHeadline.rightAccent}{" "}
                  <span className={`not-italic ${isLightText ? "text-[#ede2ce]" : "text-[#161311]"}`}>
                    {previewHeadline.rightAfter}
                  </span>
                </p>
                <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#a83823] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6]">
                  {config.primaryCtaLabel || "Shop Collection"} <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            ) : (
              <div className="relative h-[480px] w-full overflow-hidden">
                {/* Layer 0: Spanning top-left headline */}
                <div className="pointer-events-none absolute left-7 top-6 z-0 max-w-[68%]">
                  {config.eyebrow && (
                    <p className={`mb-1.5 text-[9px] font-medium uppercase tracking-[0.26em] ${isLightText ? "text-[#d6c4a4]" : "text-[#8e6e3f]"}`}>
                      {config.eyebrow}
                    </p>
                  )}
                  <p className={`whitespace-nowrap font-serif text-7xl font-normal leading-[0.82] ${isLightText ? "text-[#ede2ce]" : "text-[#161311]"}`}>
                    {previewHeadline.leftWord}
                  </p>
                  {previewHeadline.leftSub && (
                    <p className={`mt-2 text-[9px] font-light uppercase tracking-[0.22em] ${isLightText ? "text-[#c7b9a4]" : "text-[#635a52]"}`}>
                      {previewHeadline.leftSub}
                    </p>
                  )}
                </div>

                {/* Layer 1: Centered bottom-faded model */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 top-6 z-10 flex items-end justify-center">
                  {effectivePreviewImage ? (
                    isHeroCover ? (
                      <div
                        className="h-[390px] max-h-full w-full max-w-[290px] overflow-hidden rounded-t-full border border-[#3b332c] bg-[#fbf9f6]"
                        style={previewBottomFadeMask}
                      >
                        <img
                          src={effectivePreviewImage}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top"
                          style={{
                            transform: `translate(${config.imageOffsetX}%, ${config.imageOffsetY}%) scale(${config.imageScale})`,
                            transformOrigin: "center center",
                          }}
                        />
                      </div>
                    ) : (
                      <div className="flex h-full items-end justify-center" style={previewBottomFadeMask}>
                        <img
                          src={effectivePreviewImage}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="block h-[400px] max-h-full w-auto max-w-none object-contain object-top"
                          style={{
                            transform: `translate(${config.imageOffsetX}%, ${config.imageOffsetY}%) scale(${config.imageScale})`,
                            transformOrigin: "center bottom",
                          }}
                        />
                      </div>
                    )
                  ) : (
                    <div className="flex h-[360px] w-full max-w-[250px] items-center justify-center rounded-t-full border border-[#3b332c] bg-[#241f1c] text-[10px] uppercase tracking-[0.14em] text-[#d6c4a4]">
                      No Image
                    </div>
                  )}
                </div>

                {/* Layer 2: Floating left product card */}
                {previewSampleProduct && (
                  <div className={`absolute bottom-5 left-7 z-20 w-[195px] rounded-xl border p-2.5 ${isLightText ? "border-[#3a312b] bg-[#241f1c] text-[#fbf9f6]" : "border-[#dfd7cb] bg-[#fbf9f6] text-[#161311]"}`}>
                    <p className="truncate font-serif text-sm">{previewSampleProduct.title}</p>
                    <div className="mt-2 flex h-24 items-center justify-center rounded-lg bg-white p-1">
                      {previewSampleThumb && (
                        <img src={previewSampleThumb} alt="" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                      )}
                    </div>
                  </div>
                )}

                {/* Layer 2: Top-right mini preview card */}
                {previewSampleThumb && (
                  <div className={`absolute right-7 top-6 z-20 w-[106px] rounded-xl border p-1.5 ${isLightText ? "border-[#3a312b] bg-[#241f1c] text-[#fbf9f6]" : "border-[#dfd7cb] bg-[#fbf9f6] text-[#161311]"}`}>
                    <div className="flex h-20 items-center justify-center rounded-lg bg-white p-0.5">
                      <img src={previewSampleThumb} alt="" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                    </div>
                    <p className={`mt-1 inline-flex items-center gap-0.5 text-[8px] font-medium uppercase tracking-[0.12em] ${isLightText ? "text-[#d6c4a4]" : "text-[#8e6e3f]"}`}>
                      {config.secondaryCtaLabel || "View Piece"} <ArrowUpRight className="h-2 w-2" />
                    </p>
                  </div>
                )}

                {/* Layer 2: Mid-right crossing italic phrase */}
                <p className={`pointer-events-none absolute right-7 top-[44%] z-20 max-w-[320px] text-right font-serif text-4xl italic leading-[0.9] xl:text-5xl ${isLightText ? "text-[#e7a592]" : "text-[#a83823]"}`}>
                  {previewHeadline.rightAccent}{" "}
                  <span className={`not-italic ${isLightText ? "text-[#ede2ce]" : "text-[#161311]"}`}>
                    {previewHeadline.rightAfter}
                  </span>
                </p>

                {/* Layer 2: Bottom-right circular CTA */}
                <div className="absolute bottom-6 right-7 z-20 flex max-w-[260px] items-center gap-3 text-left">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#a83823] text-[#fbf9f6]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                  <p className={`line-clamp-2 text-[10px] font-light leading-snug ${isLightText ? "text-[#e4ddd2]" : "text-[#4f4740]"}`}>
                    {config.subheadline}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Step 1: Upload or Pick Image */}
        <div className="space-y-4 border border-[#d6cec2] bg-white p-5 xl:col-span-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#a83823]">Step 1</p>
              <h2 className="text-sm font-bold uppercase tracking-[0.1em]">Image Source</h2>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleUploadLocalImage}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 border border-[#161311] bg-[#f7f4ef] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] hover:bg-[#161311] hover:text-white"
              >
                <Upload className="h-3 w-3" /> Upload Photo
              </button>
            </div>
          </div>

          <div className="flex items-center border border-[#b5aa9a] bg-[#f7f4ef] px-3 py-1.5">
            <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#635a52]" />
            <input
              type="search"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Or pick a product by title, SKU..."
              className="w-full bg-transparent text-xs focus:outline-none"
            />
          </div>

          {loading ? (
            <p className="py-6 text-center text-xs text-[#635a52]">Loading products...</p>
          ) : (
            <div className="max-h-60 divide-y divide-[#ede8df] overflow-y-auto border border-[#d6cec2]">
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
                  const chosen = img.url === selectedImageUrl && !isUploadedLocal;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        setIsUploadedLocal(false);
                        setSelectedImageUrl(img.url);
                        setConfig((prev) => ({ ...prev, sourceImageUrl: img.url }));
                      }}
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

        {/* Step 2: AI Cutout + Touch-Up Brush Studio */}
        <div className="space-y-4 border border-[#d6cec2] bg-white p-5 xl:col-span-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#a83823]">Step 2</p>
              <h2 className="text-sm font-bold uppercase tracking-[0.1em]">Smart Background Remover</h2>
            </div>
            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              className="inline-flex items-center gap-1 border border-[#d6cec2] px-2 py-1 text-[10px] font-semibold uppercase hover:border-[#161311] disabled:opacity-40"
            >
              <Undo2 className="h-3 w-3" /> Undo
            </button>
          </div>

          {/* Primary AI Cutout Button */}
          <button
            type="button"
            disabled={!selectedImageUrl || imageLoading || aiBusy}
            onClick={() => void handleRunAiCutout()}
            className="flex w-full items-center justify-center gap-2 bg-[#161311] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] transition hover:bg-[#a83823] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {aiBusy
              ? "Removing Background..."
              : cloudAiConfigured
              ? "AI Remove Background (Cloud)"
              : "AI Remove Background (Free)"}
          </button>

          {aiProgress && (
            <div className="space-y-1 border border-[#d6cec2] bg-[#f7f4ef] p-2.5 text-[11px]">
              <div className="flex justify-between">
                <span className="truncate pr-2 text-[#3f3833]">{aiProgress.label}</span>
                <span className="font-mono">{aiProgress.percent}%</span>
              </div>
              <div className="h-1.5 w-full bg-[#e3dcd0]">
                <div
                  className="h-full bg-[#a83823] transition-all duration-200"
                  style={{ width: `${aiProgress.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 border border-[#d6cec2] p-0.5 text-[10px] font-semibold uppercase">
            {(
              [
                { id: "ai", label: "AI Cutout" },
                { id: "color", label: "Color Key" },
                { id: "original", label: "Original" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEngine(tab.id)}
                className={`py-1.5 ${
                  engine === tab.id ? "bg-[#161311] text-[#f7f4ef]" : "text-[#635a52]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Interactive Brush & Eyedropper Toolbar */}
          <div className="space-y-2 border border-[#ede8df] bg-[#faf7f2] p-2.5 text-[10px]">
            <div className="grid grid-cols-3 gap-1 font-semibold uppercase">
              <button
                type="button"
                onClick={() => setTool("restore")}
                className={`inline-flex items-center justify-center gap-1 border py-1.5 ${
                  tool === "restore" ? "border-[#161311] bg-[#efeae1] text-[#161311]" : "border-[#d6cec2] bg-white text-[#635a52]"
                }`}
              >
                <Paintbrush className="h-3 w-3" /> Restore
              </button>
              <button
                type="button"
                onClick={() => setTool("erase")}
                className={`inline-flex items-center justify-center gap-1 border py-1.5 ${
                  tool === "erase" ? "border-[#a83823] bg-[#a83823] text-white" : "border-[#d6cec2] bg-white text-[#635a52]"
                }`}
              >
                <Eraser className="h-3 w-3" /> Erase
              </button>
              <button
                type="button"
                onClick={() => setTool("eyedropper")}
                className={`inline-flex items-center justify-center gap-1 border py-1.5 ${
                  tool === "eyedropper" ? "border-[#161311] bg-[#161311] text-white" : "border-[#d6cec2] bg-white text-[#635a52]"
                }`}
              >
                <Pipette className="h-3 w-3" /> Pick BG
              </button>
            </div>
            {tool !== "eyedropper" && (
              <label className="flex items-center gap-2 text-[11px] text-[#635a52]">
                <span>Brush</span>
                <input
                  type="range"
                  min={8}
                  max={80}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="flex-1 accent-[#a83823]"
                />
                <span className="w-9 text-right font-mono">{brushSize}px</span>
              </label>
            )}
          </div>

          {/* Canvas Preview */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase">
            <div className="flex gap-1 border border-[#d6cec2] p-0.5">
              <button
                type="button"
                onClick={() => setCanvasView("cutout")}
                className={`px-2 py-1 ${canvasView === "cutout" ? "bg-[#161311] text-[#f7f4ef]" : "text-[#635a52]"}`}
              >
                Cutout
              </button>
              <button
                type="button"
                onClick={() => setCanvasView("original")}
                className={`px-2 py-1 ${canvasView === "original" ? "bg-[#161311] text-[#f7f4ef]" : "text-[#635a52]"}`}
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
            className="relative flex aspect-[3/4] w-full touch-none items-center justify-center overflow-hidden border border-[#d6cec2]"
            style={
              showChecker
                ? {
                    backgroundColor: "#f7f4ef",
                    backgroundImage:
                      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='8' height='8' fill='%23e6e0d6'/%3E%3Crect x='8' y='8' width='8' height='8' fill='%23e6e0d6'/%3E%3C/svg%3E\")",
                    backgroundSize: "16px 16px",
                  }
                : { backgroundColor: config.bgColor }
            }
          >
            {imageLoading && (
              <p className="absolute inset-0 z-10 flex items-center justify-center bg-[#f7f4ef]/85 text-xs text-[#161311]">
                Loading image...
              </p>
            )}
            {imageError && <p className="p-4 text-center text-xs text-[#8b1e24]">{imageError}</p>}
            {!selectedImageUrl && !imageLoading && (
              <p className="p-6 text-center text-xs text-[#8a7f74]">
                Upload a photo or choose a product image on the left.
              </p>
            )}
            <canvas
              ref={editorCanvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              title={
                tool === "restore"
                  ? "Drag over missing areas to bring the subject back"
                  : tool === "erase"
                  ? "Drag over unwanted background spots to erase them"
                  : "Click to sample a background color for Color Key"
              }
              className={`max-h-full max-w-full cursor-crosshair object-contain ${
                !selectedImageUrl || imageError ? "hidden" : ""
              }`}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-[#635a52]">
            <span>
              {tool === "restore"
                ? "Drag to restore missing parts of the dress/hair"
                : tool === "erase"
                ? "Drag to erase leftover background spots"
                : "Click image to pick a color to remove"}
            </span>
            {cutoutSizeKb !== null && engine !== "original" && (
              <span className="font-mono">~{cutoutSizeKb} KB</span>
            )}
          </div>

          {/* Color Key Controls (shown when Color Key active) */}
          {engine === "color" && (
            <div className="space-y-3 border-t border-[#d6cec2] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                  Color Key Tuning
                </span>
                <button
                  type="button"
                  disabled={!detected}
                  onClick={() => {
                    if (!detected) return;
                    setPrimaryBgColor(detected.primary);
                    setExtraBgColors([]);
                    setTolerance(detected.suggestedTolerance);
                    setFeather(8);
                    setErode(0);
                    setBgMode("edge-flood");
                  }}
                  className="inline-flex items-center gap-1 border border-[#161311] px-2 py-0.5 text-[10px] font-semibold uppercase"
                >
                  <RotateCcw className="h-2.5 w-2.5" /> Reset
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold uppercase">
                <button
                  type="button"
                  onClick={() => setBgMode("edge-flood")}
                  className={`border py-1.5 ${
                    bgMode === "edge-flood" ? "border-[#161311] bg-[#efeae1]" : "border-[#d6cec2] text-[#635a52]"
                  }`}
                >
                  Edge Flood
                </button>
                <button
                  type="button"
                  onClick={() => setBgMode("global")}
                  className={`border py-1.5 ${
                    bgMode === "global" ? "border-[#161311] bg-[#efeae1]" : "border-[#d6cec2] text-[#635a52]"
                  }`}
                >
                  Global Key
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold uppercase">
                <button
                  type="button"
                  onClick={() => {
                    setPickTarget("primary");
                    setTool("eyedropper");
                  }}
                  className={`border px-2 py-1 ${
                    pickTarget === "primary" && tool === "eyedropper"
                      ? "border-[#161311] bg-[#161311] text-white"
                      : "border-[#d6cec2]"
                  }`}
                >
                  Primary ({rgbToHex(primaryBgColor).toUpperCase()})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickTarget("extra");
                    setTool("eyedropper");
                  }}
                  className={`border px-2 py-1 ${
                    pickTarget === "extra" && tool === "eyedropper"
                      ? "border-[#a83823] bg-[#a83823] text-white"
                      : "border-[#d6cec2]"
                  }`}
                >
                  + Spot ({extraBgColors.length}/4)
                </button>
              </div>
              <div className="space-y-2 text-[11px]">
                <label className="block">
                  <div className="flex justify-between">
                    <span>Tolerance</span>
                    <span className="font-mono">{tolerance}</span>
                  </div>
                  <input type="range" min={5} max={90} value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))} className="w-full accent-[#a83823]" />
                </label>
                <label className="block">
                  <div className="flex justify-between">
                    <span>Edge Softness</span>
                    <span className="font-mono">{feather}</span>
                  </div>
                  <input type="range" min={0} max={32} value={feather} onChange={(e) => setFeather(Number(e.target.value))} className="w-full accent-[#a83823]" />
                </label>
                <label className="block">
                  <div className="flex justify-between">
                    <span>Trim Halo (Erode)</span>
                    <span className="font-mono">{erode}px</span>
                  </div>
                  <input type="range" min={0} max={3} step={1} value={erode} onChange={(e) => setErode(Number(e.target.value))} className="w-full accent-[#a83823]" />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Step 3: Background Color, Positioning & Hero Copy */}
        <div className="space-y-5 border border-[#d6cec2] bg-white p-5 xl:col-span-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#a83823]">Step 3</p>
            <h2 className="text-sm font-bold uppercase tracking-[0.1em]">Hero Background &amp; Copy</h2>
          </div>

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
                  <span className="h-3.5 w-3.5 border border-[#b5aa9a]" style={{ backgroundColor: preset.hex }} />
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={hexToRgb(config.bgColor) ? config.bgColor : "#161311"}
                onChange={(e) => setConfig((prev) => ({ ...prev, bgColor: e.target.value }))}
                className="h-9 w-12 cursor-pointer border border-[#b5aa9a] bg-white p-0.5"
              />
              <input
                value={config.bgColor}
                onChange={(e) => setConfig((prev) => ({ ...prev, bgColor: e.target.value }))}
                className="flex-1 border border-[#b5aa9a] px-3 py-1.5 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Align</span>
              <select
                value={config.imageAlign}
                onChange={(e) => setConfig((prev) => ({ ...prev, imageAlign: e.target.value as HeroImageAlign }))}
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
                onChange={(e) => setConfig((prev) => ({ ...prev, imageFit: e.target.value as HeroImageFit }))}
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
                onChange={(e) => setConfig((prev) => ({ ...prev, textTone: e.target.value as HeroTextTone }))}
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
                min={70}
                max={145}
                value={Math.round(config.imageScale * 100)}
                onChange={(e) => setConfig((prev) => ({ ...prev, imageScale: Number(e.target.value) / 100 }))}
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
                  onChange={(e) => setConfig((prev) => ({ ...prev, imageOffsetX: Number(e.target.value) }))}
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
                  onChange={(e) => setConfig((prev) => ({ ...prev, imageOffsetY: Number(e.target.value) }))}
                  className="w-full accent-[#a83823]"
                />
              </label>
            </div>
            <label className="block">
              <div className="flex justify-between text-[11px]">
                <span>Text Backdrop Opacity</span>
                <span className="font-mono">{config.overlayOpacity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={85}
                value={config.overlayOpacity}
                onChange={(e) => setConfig((prev) => ({ ...prev, overlayOpacity: Number(e.target.value) }))}
                className="w-full accent-[#a83823]"
              />
            </label>
          </div>

          <div className="space-y-2.5 border-t border-[#d6cec2] pt-3 text-xs">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Eyebrow</span>
              <input value={config.eyebrow} onChange={(e) => setConfig((prev) => ({ ...prev, eyebrow: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5" />
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Headline</span>
              <input value={config.headlineBefore} onChange={(e) => setConfig((prev) => ({ ...prev, headlineBefore: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">Accent Word</span>
                <input value={config.headlineAccent} onChange={(e) => setConfig((prev) => ({ ...prev, headlineAccent: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5" />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">After</span>
                <input value={config.headlineAfter} onChange={(e) => setConfig((prev) => ({ ...prev, headlineAfter: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5" />
              </label>
            </div>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#635a52]">Subheadline</span>
              <textarea rows={2} value={config.subheadline} onChange={(e) => setConfig((prev) => ({ ...prev, subheadline: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">Primary Button</span>
                <input value={config.primaryCtaLabel} onChange={(e) => setConfig((prev) => ({ ...prev, primaryCtaLabel: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5" />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">Primary Link</span>
                <input value={config.primaryCtaHref} onChange={(e) => setConfig((prev) => ({ ...prev, primaryCtaHref: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5 font-mono text-[11px]" />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">Secondary Button</span>
                <input value={config.secondaryCtaLabel} onChange={(e) => setConfig((prev) => ({ ...prev, secondaryCtaLabel: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5" />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#635a52]">Secondary Link</span>
                <input value={config.secondaryCtaHref} onChange={(e) => setConfig((prev) => ({ ...prev, secondaryCtaHref: e.target.value }))} className="mt-1 w-full border border-[#b5aa9a] px-2.5 py-1.5 font-mono text-[11px]" />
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
