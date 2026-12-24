"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { EmptyBagArtwork } from "@tramea/ui";
import { useCurrency } from "./currency-provider";
import { PriceSkeleton } from "./skeleton";

export interface CartItemView {
  id: string;
  variantId: string;
  productId: string;
  slug: string;
  title: string;
  variantTitle: string;
  sku: string;
  categoryName: string;
  imageUrl: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  availableStock: number;
  inStock: boolean;
  currency: string;
}

export interface CartState {
  id: string | null;
  items: CartItemView[];
  itemCount: number;
  subtotal: string;
  currency: string;
}

interface CartContextValue {
  cart: CartState;
  loading: boolean;
  drawerOpen: boolean;
  toast: string | null;
  setDrawerOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  addToCart: (variantId: string, quantity?: number) => Promise<{ ok: boolean; error?: string }>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  showToast: (msg: string) => void;
}

const emptyCart: CartState = { id: null, items: [], itemCount: 0, subtotal: "0.00", currency: "USD" };
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { format, currency, refreshing } = useCurrency();
  const [cart, setCart] = useState<CartState>(emptyCart);
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        setCart((await res.json()) as CartState);
      }
    } catch {
      // Quiet fail on first boot if DB not ready
    }
  }, []);

  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  const addToCart = useCallback(
    async (variantId: string, quantity = 1) => {
      setLoading(true);
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId, quantity }),
        });
        const data = (await res.json()) as CartState & { error?: string };
        if (!res.ok) {
          showToast(data.error ?? "Unable to add item");
          return { ok: false, error: data.error };
        }
        setCart(data);
        setDrawerOpen(true);
        showToast("Added to your shopping bag");
        return { ok: true };
      } catch {
        return { ok: false, error: "Network error while updating bag" };
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/cart/${itemId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity }),
        });
        const data = (await res.json()) as CartState & { error?: string };
        if (res.ok) setCart(data);
        else showToast(data.error ?? "Could not update quantity");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  const removeItem = useCallback(async (itemId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/cart/${itemId}`, { method: "DELETE" });
      if (res.ok) setCart((await res.json()) as CartState);
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        drawerOpen,
        toast,
        setDrawerOpen,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        showToast,
      }}
    >
      {children}

      {/* Minimalist solid toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 border border-[#2e2925] bg-[#161311] px-5 py-3 text-xs font-medium uppercase tracking-[0.14em] text-[#f7f4ef]"
        >
          {toast}
        </div>
      )}

      {/* Slide-over Shopping Bag Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close bag overlay"
            className="absolute inset-0 bg-[#161311]/55"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#d6cec2] bg-[#f7f4ef]"
          >
            <div className="flex items-center justify-between border-b border-[#d6cec2] px-6 py-5">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 text-[#a83823]" />
                <span className="text-xs font-semibold uppercase tracking-[0.16em]">
                  Shopping Bag ({cart.itemCount})
                </span>
              </div>
              <button
                type="button"
                aria-label="Close shopping bag"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 text-[#161311] transition hover:text-[#a83823]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              {cart.items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <EmptyBagArtwork className="mb-4 h-32 w-32" />
                  <p className="font-serif text-2xl font-medium">Your bag is empty</p>
                  <p className="mt-2 max-w-xs text-sm text-[#635a52]">
                    Explore tailored clothing, mulberry silk intimates, and unprocessed virgin hair.
                  </p>
                  <Link
                    href="/shop"
                    onClick={() => setDrawerOpen(false)}
                    className="mt-6 bg-[#161311] px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] transition hover:bg-[#a83823]"
                  >
                    Explore Collection
                  </Link>
                </div>
              ) : (
                <ul className="space-y-5">
                  {cart.items.map((item) => (
                    <li key={item.id} className="flex gap-4 border-b border-[#d6cec2] pb-5">
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={() => setDrawerOpen(false)}
                        className="h-24 w-20 shrink-0 overflow-hidden bg-[#ede8df]"
                      >
                        <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                      </Link>
                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/product/${item.slug}`}
                              onClick={() => setDrawerOpen(false)}
                              className="text-sm font-medium leading-snug text-[#161311] hover:text-[#a83823]"
                            >
                              {item.title}
                            </Link>
                            <button
                              type="button"
                              aria-label={`Remove ${item.title}`}
                              disabled={loading}
                              onClick={() => void removeItem(item.id)}
                              className="text-[#635a52] transition hover:text-[#8b1e24]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="mt-0.5 text-xs text-[#635a52]">{item.variantTitle}</p>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex items-center border border-[#d6cec2] bg-white">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              disabled={loading}
                              onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                              className="px-2 py-1 text-[#161311] hover:bg-[#ede8df]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-3 text-xs font-medium tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              disabled={loading || item.quantity >= item.availableStock}
                              onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                              className="px-2 py-1 text-[#161311] hover:bg-[#ede8df] disabled:opacity-40"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          {(() => {
                            const formatted = format(item.lineTotal, item.currency);
                            if (formatted === null || (currency !== item.currency.toUpperCase() && refreshing)) {
                              return <PriceSkeleton widthClass="w-14" />;
                            }
                            return (
                              <span className="text-xs font-normal tabular-nums">
                                {formatted}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cart.items.length > 0 && (
              <div className="border-t border-[#d6cec2] bg-[#ede8df] px-6 py-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#635a52]">Subtotal</span>
                  {(() => {
                    const formatted = format(cart.subtotal, cart.currency);
                    if (formatted === null || (currency !== cart.currency.toUpperCase() && refreshing)) {
                      return <PriceSkeleton widthClass="w-16" />;
                    }
                    return (
                      <span className="text-sm font-medium tabular-nums">
                        {formatted}
                      </span>
                    );
                  })()}
                </div>
                <p className="mt-1 text-[11px] text-[#635a52]">
                  Shipping and promo codes calculated at checkout.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Link
                    href="/cart"
                    onClick={() => setDrawerOpen(false)}
                    className="border border-[#161311] bg-transparent py-3 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-[#161311] transition hover:bg-[#161311] hover:text-[#f7f4ef]"
                  >
                    View Bag
                  </Link>
                  <Link
                    href="/checkout"
                    onClick={() => setDrawerOpen(false)}
                    className="bg-[#a83823] py-3 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] transition hover:bg-[#8c2d1b]"
                  >
                    Checkout
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
