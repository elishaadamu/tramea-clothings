"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { TrameaIcon } from "@tramea/ui";
import { useCart } from "./cart-provider";

const NAV_LINKS = [
  { href: "/shop", label: "Shop All" },
  { href: "/category/womens-clothing", label: "Clothing" },
  { href: "/category/lingerie-underwear", label: "Lingerie" },
  { href: "/category/hair-extensions", label: "Hair & Wigs" },
  { href: "/category/jewelry", label: "Jewelry" },
  { href: "/category/accessories", label: "Accessories" },
];

export function StoreHeader({
  announcementText = "Complimentary standard shipping on orders over $180 — Demo storefront",
}: {
  announcementText?: string;
}) {
  const { cart, setDrawerOpen } = useCart();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchOpen(false);
    setMobileOpen(false);
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#d6cec2] bg-[#f7f4ef]">
      {/* Announcement Bar */}
      <div className="bg-[#161311] px-4 py-2 text-center text-[11px] font-medium uppercase tracking-[0.14em] text-[#f7f4ef]">
        <span>{announcementText}</span>
        <Link href="/track" className="ml-4 hidden border-b border-[#8e6e3f] text-[#ded0bc] hover:text-white sm:inline">
          Track Order
        </Link>
      </div>

      {/* Main Nav */}
      <div className="mx-auto flex h-18 max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="p-1.5 text-[#161311] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link href="/" className="flex items-center gap-2.5" aria-label="TRAMÉA Home">
            <TrameaIcon className="h-8 w-8" />
            <span className="font-serif text-[26px] font-semibold tracking-[0.22em] text-[#161311]">
              TRAMÉA
            </span>
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#161311] transition hover:text-[#a83823]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            aria-label="Search catalog"
            onClick={() => setSearchOpen((v) => !v)}
            className="p-1.5 text-[#161311] transition hover:text-[#a83823]"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
          <Link
            href="/wishlist"
            aria-label="Wishlist"
            className="hidden p-1.5 text-[#161311] transition hover:text-[#a83823] sm:inline-flex"
          >
            <Heart className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </Link>
          <Link
            href="/account"
            aria-label="Customer account"
            className="p-1.5 text-[#161311] transition hover:text-[#a83823]"
          >
            <User className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </Link>
          <button
            type="button"
            aria-label={`Open shopping bag, ${cart.itemCount} items`}
            onClick={() => setDrawerOpen(true)}
            className="relative inline-flex items-center gap-1.5 p-1.5 text-[#161311] transition hover:text-[#a83823]"
          >
            <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.6} />
            {cart.itemCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center bg-[#a83823] px-1 font-mono text-[10px] font-semibold text-[#f7f4ef]">
                {cart.itemCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#d6cec2] bg-[#ede8df] px-4 py-4">
          <form onSubmit={submitSearch} className="mx-auto flex max-w-2xl items-center gap-3">
            <Search className="h-4 w-4 text-[#635a52]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dresses, silk lingerie, HD lace wigs, brass cuffs..."
              className="flex-1 border-b border-[#161311] bg-transparent py-2 text-sm text-[#161311] placeholder:text-[#635a52] focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              className="bg-[#161311] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823]"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile Nav */}
      {mobileOpen && (
        <nav aria-label="Mobile navigation" className="border-t border-[#d6cec2] bg-[#f7f4ef] px-6 py-5 lg:hidden">
          <ul className="space-y-4">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block text-sm font-medium uppercase tracking-[0.14em] text-[#161311]"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li className="border-t border-[#d6cec2] pt-4 flex gap-6 text-xs uppercase tracking-[0.12em] text-[#635a52]">
              <Link href="/wishlist" onClick={() => setMobileOpen(false)}>Wishlist</Link>
              <Link href="/track" onClick={() => setMobileOpen(false)}>Track Order</Link>
              <Link href="/account" onClick={() => setMobileOpen(false)}>Account</Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
