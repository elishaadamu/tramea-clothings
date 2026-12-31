"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Heart, Minus, Play, Plus, Ruler, ShieldCheck, Star, Truck, X, ZoomIn } from "lucide-react";
import { formatMoney } from "@tramea/shared";
import { useCart } from "./cart-provider";
import { useCurrency } from "./currency-provider";
import { useAffinity } from "./affinity-provider";
import { useWishlist } from "./wishlist-provider";
import { PriceSkeleton } from "./skeleton";
import { isLightSwatch, resolveColorHex } from "@/lib/color-swatches";
import { resolveSizeGuide } from "@/lib/size-guide";

interface VariantView {
  id: string;
  sku: string;
  title: string;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  length: string | null;
  price: string;
  compareAtPrice: string | null;
  currency: string;
  availabilityStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  stock: number;
}

interface ReviewView {
  id: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

interface ProductDetailProps {
  product: {
    id: string;
    sku: string;
    slug: string;
    title: string;
    subtitle: string | null;
    description: string;
    categoryName: string;
    categorySlug: string;
    sizeGuideType: string;
    specifications: Record<string, string>;
    images: Array<{ id: string; url: string; altText: string; variantColor?: string | null }>;
    videos?: Array<{ id: string; url: string; posterUrl?: string | null; title?: string | null }>;
    initialColor?: string | null;
    reviewEligibility?: "ELIGIBLE" | "SIGNED_OUT" | "NO_PURCHASE" | "ALREADY_REVIEWED";
    variants: VariantView[];
    reviews: ReviewView[];
  };
}

export function ProductDetailClient({ product }: ProductDetailProps) {
  const { addToCart, showToast } = useCart();
  const { currency, format, refreshing } = useCurrency();
  const { track } = useAffinity();
  const { isWishlisted, toggleWishlist: toggleWishlistItem } = useWishlist();
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [activeVideoIdx, setActiveVideoIdx] = useState<number | null>(null);
  const videos = product.videos ?? [];
  const activeVideo = activeVideoIdx !== null ? (videos[activeVideoIdx] ?? null) : null;
  const [zoomOpen, setZoomOpen] = useState(false);
  const [magnify, setMagnify] = useState<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 50,
    y: 50,
  });
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const wishlisted = isWishlisted(product.id);

  const colors = useMemo(
    () =>
      Array.from(
        new Map(
          product.variants
            .filter((v) => v.color)
            .map((v) => {
              const name = v.color!;
              const colorKey = name.trim().toLowerCase();
              const colorVariants = product.variants.filter((pv) => pv.color === name);
              const anyInStock = colorVariants.some(
                (pv) => pv.availabilityStatus !== "OUT_OF_STOCK" && pv.stock > 0
              );
              const imageUrl =
                product.images.find(
                  (img) => img.variantColor?.trim().toLowerCase() === colorKey
                )?.url ?? null;
              return [
                name,
                {
                  name,
                  hex: resolveColorHex(name, v.colorHex),
                  imageUrl,
                  inStock: anyInStock,
                },
              ];
            })
        ).values()
      ).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })),
    [product.variants, product.images]
  );

  const sizeOptions = useMemo(
    () =>
      Array.from(
        new Set(product.variants.map((v) => v.length ?? v.size ?? "One Size"))
      ),
    [product.variants]
  );

  const matchedInitialColor = useMemo(() => {
    if (!product.initialColor) return null;
    const target = product.initialColor.trim().toLowerCase();
    return colors.find((c) => c.name.toLowerCase() === target)?.name ?? null;
  }, [colors, product.initialColor]);

  const initialVariant =
    (matchedInitialColor
      ? product.variants.find(
          (v) =>
            v.color === matchedInitialColor &&
            v.availabilityStatus !== "OUT_OF_STOCK" &&
            v.stock > 0
        ) ?? product.variants.find((v) => v.color === matchedInitialColor)
      : undefined) ??
    product.variants.find((v) => v.availabilityStatus !== "OUT_OF_STOCK" && v.stock > 0) ??
    product.variants[0];

  const [selectedColor, setSelectedColor] = useState<string>(
    matchedInitialColor ?? initialVariant?.color ?? colors[0]?.name ?? ""
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    initialVariant?.length ?? initialVariant?.size ?? sizeOptions[0] ?? "One Size"
  );

  const hasColorTaggedImages = useMemo(
    () => product.images.some((img) => Boolean(img.variantColor)),
    [product.images]
  );

  // When landing via ?color=..., align initial image if a matching variantColor image exists
  React.useEffect(() => {
    if (!selectedColor) return;
    const matchIdx = product.images.findIndex(
      (img) => img.variantColor?.trim().toLowerCase() === selectedColor.trim().toLowerCase()
    );
    if (matchIdx >= 0) setActiveImageIdx(matchIdx);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Record product view impression and subtle 10-second dwell bonus
  React.useEffect(() => {
    track("view", { id: product.id, categorySlug: product.categorySlug });
    const dwellTimer = window.setTimeout(() => {
      track("dwell", { id: product.id, categorySlug: product.categorySlug });
    }, 10000);
    return () => window.clearTimeout(dwellTimer);
  }, [product.id, product.categorySlug, track]);

  function handleSelectColor(colorName: string) {
    setSelectedColor(colorName);
    track("variant_select", { id: product.id, categorySlug: product.categorySlug });

    const variantsForColor = product.variants.filter((v) => v.color === colorName);
    const currentSizeStillValid = variantsForColor.find(
      (v) =>
        (v.length ?? v.size ?? "One Size") === selectedSize &&
        v.availabilityStatus !== "OUT_OF_STOCK" &&
        v.stock > 0
    );
    const nextVariant =
      currentSizeStillValid ??
      variantsForColor.find((v) => v.availabilityStatus !== "OUT_OF_STOCK" && v.stock > 0) ??
      variantsForColor[0];

    if (nextVariant) {
      const nextSize = nextVariant.length ?? nextVariant.size ?? "One Size";
      setSelectedSize(nextSize);
      setQty((prev) => Math.max(1, Math.min(prev, Math.max(1, nextVariant.stock))));
    }

    const matchingImageIdx = product.images.findIndex(
      (img) => img.variantColor?.trim().toLowerCase() === colorName.trim().toLowerCase()
    );
    if (matchingImageIdx >= 0) {
      setActiveVideoIdx(null);
      setActiveImageIdx(matchingImageIdx);
    }
  }

  function handleSelectSize(sz: string) {
    setSelectedSize(sz);
    track("variant_select", { id: product.id, categorySlug: product.categorySlug });
    const candidate = product.variants.find(
      (v) =>
        (!selectedColor || v.color === selectedColor) &&
        (v.length ?? v.size ?? "One Size") === sz
    );
    if (candidate && candidate.stock > 0) {
      setQty((prev) => Math.max(1, Math.min(prev, candidate.stock)));
    }
  }

  const activeVariant = useMemo(() => {
    const exact = product.variants.find(
      (v) =>
        (!selectedColor || v.color === selectedColor) &&
        (v.length ?? v.size ?? "One Size") === selectedSize
    );
    if (exact) return exact;
    if (selectedColor) {
      const sameColor = product.variants.filter((v) => v.color === selectedColor);
      return (
        sameColor.find((v) => v.availabilityStatus !== "OUT_OF_STOCK" && v.stock > 0) ??
        sameColor[0] ??
        null
      );
    }
    return product.variants.find((v) => (v.length ?? v.size ?? "One Size") === selectedSize) ?? initialVariant ?? null;
  }, [product.variants, selectedColor, selectedSize, initialVariant]);

  const activeColorMeta = useMemo(
    () => colors.find((c) => c.name === selectedColor) ?? null,
    [colors, selectedColor]
  );

  const inStock = Boolean(
    activeVariant && activeVariant.availabilityStatus !== "OUT_OF_STOCK" && activeVariant.stock > 0
  );

  // Review state
  const [reviews, setReviews] = useState(product.reviews);
  const [submittedByMe, setSubmittedByMe] = useState(false);
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revBody, setRevBody] = useState("");
  const [revBusy, setRevBusy] = useState(false);
  const eligibility = submittedByMe
    ? "ALREADY_REVIEWED"
    : (product.reviewEligibility ?? "SIGNED_OUT");

  const activeImage = product.images[activeImageIdx] ?? product.images[0] ?? {
    id: "fallback",
    url: "/images/cat-clothing.jpg",
    altText: product.title,
  };

  async function handleAddToCart() {
    if (!activeVariant || !inStock) return;
    setAdding(true);
    try {
      track("cart_add", { id: product.id, categorySlug: product.categorySlug });
      await addToCart(activeVariant.id, qty);
    } finally {
      setAdding(false);
    }
  }

  async function handleWishlist() {
    const result = await toggleWishlistItem(product.id, activeVariant?.id);
    if (result === "auth_required") {
      showToast("Sign in to save items to your wishlist");
      return;
    }
    if (result === "saved") {
      track("wishlist", { id: product.id, categorySlug: product.categorySlug });
      showToast("Saved to wishlist");
    } else if (result === "removed") {
      showToast("Removed from wishlist");
    } else {
      showToast("Could not update wishlist right now");
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    setRevBusy(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: revRating,
          title: revTitle,
          body: revBody,
        }),
      });
      const data = (await res.json()) as { review?: ReviewView; error?: string };
      if (res.ok && data.review) {
        setReviews((prev) => [data.review!, ...prev]);
        setSubmittedByMe(true);
        setRevTitle("");
        setRevBody("");
        showToast("Thank you — your verified review has been published.");
      } else {
        showToast(data.error ?? "Could not submit review");
      }
    } finally {
      setRevBusy(false);
    }
  }

  const resolvedSizeGuide = useMemo(
    () =>
      resolveSizeGuide({
        storedType: product.sizeGuideType,
        categorySlug: product.categorySlug,
        title: product.title,
        specifications: product.specifications,
        sizeOptions,
      }),
    [product.sizeGuideType, product.categorySlug, product.title, product.specifications, sizeOptions]
  );
  const sizeGuide = resolvedSizeGuide.guide;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 lg:px-10 lg:py-6">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Image Gallery (fits cleanly alongside all styles within 100vh) */}
        <div className="min-w-0 lg:col-span-7">
          <div className="mx-auto w-full lg:max-w-[620px]">
            <div
              className={`relative flex h-[44vh] w-full items-center justify-center overflow-hidden rounded-xl sm:h-[50vh] lg:h-[52vh] lg:max-h-[470px] ${
                activeVideo ? "bg-[#161311]" : "bg-transparent"
              }`}
            >
              {activeVideo ? (
                <video
                  key={activeVideo.id}
                  src={activeVideo.url}
                  poster={activeVideo.posterUrl ?? activeImage.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-contain"
                />
              ) : (
                <>
                  <div
                    onPointerEnter={(e) => {
                      if (e.pointerType !== "mouse") return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                      const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                      setMagnify({ active: true, x, y });
                    }}
                    onPointerMove={(e) => {
                      if (e.pointerType !== "mouse") return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                      const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                      setMagnify({ active: true, x, y });
                    }}
                    onPointerLeave={() => {
                      setMagnify((prev) => (prev.active ? { ...prev, active: false } : prev));
                    }}
                    className="relative inline-flex h-full max-w-full items-center justify-center overflow-hidden rounded-xl lg:cursor-crosshair"
                  >
                    <img
                      src={activeImage.url}
                      alt={activeImage.altText}
                      referrerPolicy="no-referrer"
                      style={{ transformOrigin: `${magnify.x}% ${magnify.y}%` }}
                      className={`block h-full w-auto max-w-full object-contain transition-transform duration-150 ease-out will-change-transform ${
                        magnify.active ? "lg:scale-[2.0]" : "scale-100"
                      }`}
                    />
                  </div>
                  {activeColorMeta && !hasColorTaggedImages && colors.length > 1 && (
                    <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-2 border border-[#d6cec2] bg-[#f7f4ef]/95 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#161311]">
                      <span
                        className={`h-3 w-3 border ${isLightSwatch(activeColorMeta.hex) ? "border-[#635a52]" : "border-[#b5aa9a]"}`}
                        style={{ backgroundColor: activeColorMeta.hex }}
                      />
                      {activeColorMeta.name}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    aria-label="Zoom product image"
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 border border-[#161311] bg-[#f7f4ef]/95 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#161311] hover:text-[#f7f4ef] lg:hidden"
                  >
                    <ZoomIn className="h-3.5 w-3.5" /> Zoom
                  </button>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-3 right-3 hidden items-center gap-1.5 border border-[#d6cec2] bg-[#f7f4ef]/90 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#161311] transition-opacity duration-150 lg:inline-flex ${
                      magnify.active ? "opacity-0" : "opacity-100"
                    }`}
                  >
                    <ZoomIn className="h-3 w-3" /> Hover to magnify
                  </span>
                </>
              )}
            </div>

            {(product.images.length > 1 || videos.length > 0) && (
              <div className="mt-2.5 grid w-full grid-cols-5 gap-1.5 sm:grid-cols-6 lg:grid-cols-6 xl:grid-cols-7">
                {videos.map((vid, vi) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => {
                      setMagnify((prev) => (prev.active ? { ...prev, active: false } : prev));
                      setActiveVideoIdx(vi);
                    }}
                    aria-label={vid.title ? `Play video: ${vid.title}` : `Play product video ${vi + 1}`}
                    className={`relative aspect-square w-full overflow-hidden rounded-md bg-[#161311] p-0 transition ${
                      activeVideoIdx === vi
                        ? "ring-2 ring-[#a83823] ring-offset-2 ring-offset-[#f7f4ef]"
                        : "opacity-90 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={vid.posterUrl ?? activeImage.url}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="block h-full w-full object-cover object-top opacity-75"
                    />
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-[#161311]/35 text-[#fbf9f6]">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#161311]/85 ring-1 ring-[#fbf9f6]/60">
                        <Play className="ml-0.5 h-3 w-3 fill-current" strokeWidth={1.6} />
                      </span>
                      <span className="text-[8px] font-medium uppercase tracking-[0.12em]">
                        Video
                      </span>
                    </span>
                  </button>
                ))}
                {product.images.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      setActiveVideoIdx(null);
                      setActiveImageIdx(i);
                    }}
                    className={`aspect-square w-full overflow-hidden rounded-md p-0 transition ${
                      activeVideoIdx === null && i === activeImageIdx
                        ? "ring-2 ring-[#a83823] ring-offset-2 ring-offset-[#f7f4ef]"
                        : "opacity-85 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.altText}
                      referrerPolicy="no-referrer"
                      className="block h-full w-full object-cover object-top"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Product Info, Styles & Variant Purchase Panel (compact width) */}
        <div className="min-w-0 lg:col-span-5 lg:max-w-[490px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e542e]">
            {product.categoryName}
          </p>
          <h1 className="mt-1.5 font-serif text-2xl font-normal leading-snug sm:text-[1.75rem] lg:text-[2rem]">
            {product.title}
          </h1>
          {product.subtitle && (
            <p className="mt-2 text-sm font-light text-[#635a52]">{product.subtitle}</p>
          )}

          <div className="mt-5 flex flex-wrap items-baseline gap-3 border-b border-[#e5ded3] pb-5">
            {(() => {
              const activeCurrency = activeVariant?.currency ?? "USD";
              const formatted = format(activeVariant?.price ?? "0.00", activeCurrency);
              const compareFormatted = activeVariant?.compareAtPrice
                ? format(activeVariant.compareAtPrice, activeCurrency)
                : null;
              const loadingPrice =
                formatted === null || (currency !== activeCurrency.toUpperCase() && refreshing);
              if (loadingPrice) {
                return <PriceSkeleton widthClass="h-7 w-28" />;
              }
              return (
                <>
                  <span className="text-2xl font-normal tabular-nums text-[#161311]">
                    {formatted}
                  </span>
                  {compareFormatted && (
                    <span className="text-sm font-light tabular-nums text-[#786f66] line-through">
                      {compareFormatted}
                    </span>
                  )}
                </>
              );
            })()}
            {currency !== (activeVariant?.currency ?? "USD") && activeVariant && (
              <span className="text-[11px] font-light text-[#786f66]">
                ({formatMoney(activeVariant.price, activeVariant.currency)} base)
              </span>
            )}
            <span className="ml-auto font-mono text-[10px] font-normal text-[#786f66]">
              SKU: {activeVariant?.sku ?? product.sku}
            </span>
          </div>

          {/* Colour Selector */}
          {colors.length > 0 && (
            <div className="mt-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#635a52]">
                Colour: <span className="text-[#161311]">{selectedColor}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {colors.map((c) => {
                  const active = c.name === selectedColor;
                  const light = isLightSwatch(c.hex);
                  return (
                    <button
                      key={c.name}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectColor(c.name)}
                      className={`inline-flex items-center gap-2 border text-xs transition ${
                        c.imageUrl ? "py-1.5 pl-1.5 pr-3" : "px-3 py-2"
                      } ${
                        active
                          ? "border-[#161311] bg-[#ede8df] font-semibold ring-1 ring-[#a83823]"
                          : c.inStock
                          ? "border-[#d6cec2] bg-white hover:border-[#161311]"
                          : "border-[#d6cec2] bg-[#f7f4ef] text-[#9c9288] hover:border-[#635a52]"
                      }`}
                    >
                      {c.imageUrl ? (
                        <span
                          className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-[#f1ede6] p-0 ${
                            !c.inStock ? "opacity-45" : ""
                          }`}
                        >
                          <img
                            src={c.imageUrl}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="block h-full w-full object-cover object-top"
                          />
                          {active && (
                            <span className="absolute inset-0 flex items-center justify-center bg-[#161311]/45">
                              <Check className="h-3 w-3 text-[#f7f4ef]" />
                            </span>
                          )}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center border ${
                            light ? "border-[#635a52]" : "border-[#b5aa9a]"
                          } ${!c.inStock ? "opacity-45" : ""}`}
                          style={{ backgroundColor: c.hex }}
                        >
                          {active && (
                            <Check className={`h-2.5 w-2.5 ${light ? "text-[#161311]" : "text-[#f7f4ef]"}`} />
                          )}
                        </span>
                      )}
                      <span className={!c.inStock ? "line-through" : ""}>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size / Length Selector */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#635a52]">
                {resolvedSizeGuide.optionLabel}:{" "}
                <span className="text-[#161311]">{selectedSize}</span>
              </p>
              {sizeGuide && (
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6e542e] underline hover:text-[#a83823]"
                >
                  <Ruler className="h-3.5 w-3.5" /> Size Guide
                </button>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {sizeOptions.map((sz) => {
                const candidate = product.variants.find(
                  (v) =>
                    (!selectedColor || v.color === selectedColor) &&
                    (v.length ?? v.size ?? "One Size") === sz
                );
                const unavailable =
                  !candidate || candidate.availabilityStatus === "OUT_OF_STOCK" || candidate.stock <= 0;
                const active = sz === selectedSize;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={unavailable}
                    onClick={() => handleSelectSize(sz)}
                    className={`min-w-[54px] border px-3.5 py-2.5 font-mono text-xs transition ${
                      unavailable
                        ? "cursor-not-allowed border-[#d6cec2] bg-[#ede8df] text-[#9c9288] line-through"
                        : active
                        ? "border-[#161311] bg-[#161311] font-semibold text-[#f7f4ef]"
                        : "border-[#b5aa9a] bg-white text-[#161311] hover:border-[#161311]"
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Availability Status */}
          <div className="mt-5 flex items-center gap-2 text-xs">
            {inStock ? (
              activeVariant && activeVariant.stock <= 5 ? (
                <span className="inline-flex items-center gap-1.5 bg-[#f5ebdc] px-3 py-1 font-medium text-[#7c4f0b]">
                  Low stock — {activeVariant.stock} remaining
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 bg-[#efeae1] px-3 py-1 font-medium text-[#2b241d]">
                  <Check className="h-3.5 w-3.5" /> In Stock &amp; Ready to Prepare
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-[#f3e3e4] px-3 py-1 font-medium text-[#8b1e24]">
                Out of Stock — Select another option
              </span>
            )}
          </div>

          {/* Quantity + CTA */}
          <div className="mt-6 flex min-w-0 items-stretch gap-2 sm:gap-3">
            <div className="flex shrink-0 items-center border border-[#161311] bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-2.5 py-3 hover:bg-[#ede8df] sm:px-3 sm:py-3.5"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-7 text-center font-mono text-sm tabular-nums sm:w-9">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!activeVariant || qty >= activeVariant.stock}
                onClick={() => setQty((q) => Math.min(activeVariant?.stock ?? 10, q + 1))}
                className="px-2.5 py-3 hover:bg-[#ede8df] disabled:opacity-40 sm:px-3 sm:py-3.5"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              disabled={!inStock || adding}
              onClick={() => void handleAddToCart()}
              className="min-w-0 flex-1 whitespace-nowrap bg-[#a83823] px-2.5 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#f7f4ef] transition hover:bg-[#8c2d1b] disabled:cursor-not-allowed disabled:bg-[#b5aa9a] sm:px-6 sm:py-3.5 sm:text-xs sm:tracking-[0.16em]"
            >
              {!inStock ? "Unavailable" : adding ? "Adding..." : "Add to Bag"}
            </button>
            <button
              type="button"
              aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
              aria-pressed={wishlisted}
              onClick={() => void handleWishlist()}
              className={`inline-flex shrink-0 items-center justify-center border px-3 transition sm:px-4 ${
                wishlisted
                  ? "border-[#a83823] bg-[#fdf3f0] text-[#a83823] hover:bg-[#a83823] hover:text-[#f7f4ef]"
                  : "border-[#161311] hover:bg-[#161311] hover:text-[#f7f4ef]"
              }`}
            >
              <Heart className="h-4 w-4" fill={wishlisted ? "currentColor" : "none"} />
            </button>
          </div>

          {/* Delivery Info */}
          <div className="mt-7 space-y-2.5 border-y border-[#d6cec2] py-5 text-xs text-[#3f3833]">
            <p className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-[#8e6e3f]" />
              Standard tracked dispatch: 7–12 business days · Free over $180
            </p>
            <p className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#8e6e3f]" />
              14-day unworn returns &amp; exchanges on apparel and sealed hair units
            </p>
          </div>

          {/* Description & Specs */}
          {product.description.trim().length > 0 && (
            <div className="mt-7">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e542e]">
                Description
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#3f3833]">
                {product.description}
              </p>
            </div>
          )}

          {Object.keys(product.specifications).length > 0 && (
            <div className="mt-7">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e542e]">
                Specifications
              </h2>
              <dl className="mt-3 divide-y divide-[#d6cec2] border border-[#d6cec2] bg-white text-xs">
                {Object.entries(product.specifications).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-3 gap-2 px-4 py-3">
                    <dt className="font-semibold text-[#635a52]">{k}</dt>
                    <dd className="col-span-2 text-[#161311]">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Customer Reviews */}
      <section id="reviews" className="mt-20 scroll-mt-24 border-t border-[#d6cec2] pt-14">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
              Client Feedback
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium">
              Reviews ({reviews.length})
            </h2>
            <div className="mt-6 space-y-5">
              {reviews.length === 0 ? (
                <p className="text-sm text-[#635a52]">Be the first client to review this piece.</p>
              ) : (
                reviews.map((r) => (
                  <article key={r.id} className="border border-[#d6cec2] bg-white p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="h-3.5 w-3.5"
                            fill={idx < r.rating ? "#8e6e3f" : "none"}
                            stroke="#8e6e3f"
                          />
                        ))}
                      </div>
                      {r.verifiedPurchase && (
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#2b241d]">
                          Verified Purchase
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-sm font-semibold">{r.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#3f3833]">{r.body}</p>
                    <p className="mt-3 font-mono text-[11px] text-[#635a52]">{r.authorName}</p>
                  </article>
                ))
              )}
            </div>
          </div>

          {eligibility === "ELIGIBLE" ? (
            <form onSubmit={submitReview} className="h-fit border border-[#d6cec2] bg-[#ede8df] p-7 lg:col-span-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#2b241d]">
                Verified Buyer
              </p>
              <h3 className="mt-1 font-serif text-2xl font-medium">Rate &amp; Review This Piece</h3>
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                    Rating
                  </label>
                  <select
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                    className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2.5 text-sm"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Star{n > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                    Headline
                  </label>
                  <input
                    required
                    value={revTitle}
                    onChange={(e) => setRevTitle(e.target.value)}
                    placeholder="Impeccable fit"
                    className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                    Your Experience
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={revBody}
                    onChange={(e) => setRevBody(e.target.value)}
                    placeholder="Share notes on quality, sizing, or finish..."
                    className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={revBusy}
                  className="w-full bg-[#161311] py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823]"
                >
                  {revBusy ? "Submitting..." : "Publish Verified Review"}
                </button>
              </div>
            </form>
          ) : (
            <div className="h-fit border border-[#d6cec2] bg-[#ede8df] p-7 lg:col-span-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6e542e]">
                Verified Reviews Only
              </p>
              <h3 className="mt-2 font-serif text-2xl font-medium">
                {eligibility === "ALREADY_REVIEWED"
                  ? "Thank You for Your Review"
                  : "Purchased This Piece?"}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#3f3833]">
                {eligibility === "ALREADY_REVIEWED"
                  ? "You have already submitted a verified review for this piece."
                  : eligibility === "SIGNED_OUT"
                  ? "Only clients who have purchased this piece can leave a rating and review. Sign in with the account used at checkout."
                  : "Reviews are reserved strictly for verified buyers who have completed an order containing this piece."}
              </p>
              {eligibility === "SIGNED_OUT" && (
                <Link
                  href={`/login?next=${encodeURIComponent(`/product/${product.slug}#reviews`)}`}
                  className="mt-5 inline-block bg-[#161311] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823]"
                >
                  Sign In to Review
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Image Zoom Lightbox */}
      {zoomOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/90 p-4">
          <button
            type="button"
            aria-label="Close zoom modal"
            onClick={() => setZoomOpen(false)}
            className="absolute right-6 top-6 bg-[#f7f4ef] p-2 text-[#161311]"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={activeImage.url}
            alt={activeImage.altText}
            referrerPolicy="no-referrer"
            className="max-h-[90vh] max-w-full border border-[#8e6e3f] object-contain"
          />
        </div>
      )}

      {/* Size Guide Modal */}
      {sizeGuideOpen && sizeGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161311]/70 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSizeGuideOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#161311] bg-[#f7f4ef] p-7">
            <div className="flex items-center justify-between border-b border-[#d6cec2] pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6e542e]">
                  {product.categoryName}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-medium">{sizeGuide.heading}</h2>
              </div>
              <button type="button" onClick={() => setSizeGuideOpen(false)} aria-label="Close size guide">
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#635a52]">{sizeGuide.note}</p>

            {resolvedSizeGuide.productSpecificRows && (
              <div className="mt-5 border border-[#d6cec2] bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6e542e]">
                  This Piece&apos;s Measurements
                </p>
                <dl className="mt-2 divide-y divide-[#d6cec2] text-xs">
                  {resolvedSizeGuide.productSpecificRows.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-1.5">
                      <dt className="font-semibold text-[#635a52]">{k}</dt>
                      <dd className="text-right font-mono text-[#161311]">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <table className="mt-5 w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#161311] uppercase tracking-[0.1em] text-[#635a52]">
                  {sizeGuide.headers.map((h) => (
                    <th key={h} className="py-2 pr-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d6cec2]">
                {sizeGuide.rows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, i) => (
                      <td key={i} className={`py-2.5 pr-3 ${i === 0 ? "font-semibold" : "font-mono"}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {sizeOptions.length > 0 && (
              <p className="mt-4 border-t border-[#d6cec2] pt-3 text-[11px] text-[#635a52]">
                Options on this product:{" "}
                <span className="font-mono text-[#161311]">{sizeOptions.join(", ")}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
