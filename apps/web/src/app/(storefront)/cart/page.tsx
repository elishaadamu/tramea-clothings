"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { EmptyBagArtwork } from "@tramea/ui";
import { useCart } from "@/components/cart-provider";
import { useCurrency } from "@/components/currency-provider";
import { PriceSkeleton } from "@/components/skeleton";
import { PersonalizedShelf } from "@/components/personalized-shelf";

export default function CartPage() {
  const { cart, loading, updateQuantity, removeItem } = useCart();
  const { format, currency, refreshing } = useCurrency();

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-14 lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
        Your Selection
      </p>
      <h1 className="mt-2 font-serif text-4xl font-medium">Shopping Bag</h1>

      {cart.items.length === 0 ? (
        <div className="mt-14 flex flex-col items-center border border-[#d6cec2] bg-white py-20 text-center">
          <EmptyBagArtwork className="mb-5 h-36 w-36" />
          <h2 className="font-serif text-2xl font-medium">Your bag is currently empty</h2>
          <p className="mt-2 text-sm text-[#635a52]">Explore our latest ready-to-wear, intimates, and virgin hair.</p>
          <Link
            href="/shop"
            className="mt-7 bg-[#161311] px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823]"
          >
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ul className="divide-y divide-[#d6cec2] border-y border-[#d6cec2]">
              {cart.items.map((item) => (
                <li key={item.id} className="flex gap-5 py-6">
                  <Link href={`/product/${item.slug}`} className="h-32 w-24 shrink-0 bg-[#ede8df]">
                    <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                          {item.categoryName}
                        </p>
                        <Link href={`/product/${item.slug}`} className="mt-1 block text-base font-medium hover:text-[#a83823]">
                          {item.title}
                        </Link>
                        <p className="mt-1 text-xs text-[#635a52]">{item.variantTitle} · SKU {item.sku}</p>
                      </div>
                      {(() => {
                        const formatted = format(item.lineTotal, item.currency);
                        if (formatted === null || (currency !== item.currency.toUpperCase() && refreshing)) {
                          return <PriceSkeleton widthClass="w-16" />;
                        }
                        return (
                          <span className="text-sm font-normal tabular-nums">
                            {formatted}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center border border-[#b5aa9a] bg-white">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                          className="px-2.5 py-1.5 hover:bg-[#ede8df]"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-4 font-mono text-xs tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={loading || item.quantity >= item.availableStock}
                          onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                          className="px-2.5 py-1.5 hover:bg-[#ede8df] disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeItem(item.id)}
                        className="inline-flex items-center gap-1 text-xs text-[#635a52] hover:text-[#8b1e24]"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <aside className="h-fit border border-[#d6cec2] bg-[#ede8df] p-7 lg:col-span-4">
            <h2 className="font-serif text-2xl font-medium">Order Summary</h2>
            <div className="mt-5 space-y-3 border-b border-[#d6cec2] pb-5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#635a52]">Subtotal</span>
                {(() => {
                  const formatted = format(cart.subtotal, cart.currency);
                  if (formatted === null || (currency !== cart.currency.toUpperCase() && refreshing)) {
                    return <PriceSkeleton widthClass="w-20" />;
                  }
                  return (
                    <span className="text-sm font-medium tabular-nums">
                      {formatted}
                    </span>
                  );
                })()}
              </div>
              <div className="flex justify-between text-xs text-[#635a52]">
                <span>Shipping</span>
                <span>{Number(cart.subtotal) >= 180 ? "Complimentary" : "Calculated at checkout"}</span>
              </div>
            </div>
            <Link
              href="/checkout"
              className="mt-6 block w-full bg-[#a83823] py-4 text-center text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#8c2d1b]"
            >
              Proceed to Checkout
            </Link>
            <Link
              href="/shop"
              className="mt-3 block text-center text-[11px] uppercase tracking-[0.14em] text-[#635a52] hover:text-[#161311]"
            >
              Continue Shopping
            </Link>
          </aside>
        </div>
      )}

      <div className="mt-14">
        <PersonalizedShelf
          eyebrow="Picked For You"
          heading="Pieces You Recently Explored"
          limit={4}
          compact
          surfaceClassName="border-t border-[#e5ded3] bg-transparent"
        />
      </div>
    </div>
  );
}
