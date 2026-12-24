import React from "react";
import Link from "next/link";
import { TrameaIcon } from "@tramea/ui";
import { NewsletterForm } from "./newsletter-form";
import { CurrencySelector } from "./currency-provider";

export function StoreFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-[#2e2925] bg-[#161311] text-[#f7f4ef]">
      {/* Subtle geometric polygonal corner facets */}
      <svg
        viewBox="0 0 400 260"
        className="pointer-events-none absolute right-0 top-0 h-56 w-80 opacity-30"
        aria-hidden="true"
      >
        <polygon points="180,0 400,0 400,260" fill="#211d1a" />
        <polygon points="310,0 400,0 400,140" fill="#a83823" opacity="0.55" />
        <polygon points="180,0 192,0 400,248 400,260" fill="#8e6e3f" opacity="0.4" />
      </svg>

      <div className="relative mx-auto max-w-[1400px] px-6 py-16 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <TrameaIcon className="h-9 w-9" inverse />
              <span className="font-serif text-3xl font-semibold tracking-[0.22em]">TRAMÉA</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#b7afa6]">
              Composed women&apos;s ready-to-wear, mulberry silk intimates, unprocessed virgin human hair, and sculptural accessories — delivered worldwide in signature matte obsidian packaging.
            </p>
            <div className="mt-6">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8e6e3f]">
                Private Atelier Dispatches
              </p>
              <NewsletterForm dark />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8 lg:pl-12">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8e6e3f]">
                Collections
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-[#d6cec2]">
                <li><Link href="/shop" className="hover:text-white">Shop All</Link></li>
                <li><Link href="/category/womens-clothing" className="hover:text-white">Women&apos;s Clothing</Link></li>
                <li><Link href="/category/lingerie-underwear" className="hover:text-white">Lingerie &amp; Intimates</Link></li>
                <li><Link href="/category/hair-extensions" className="hover:text-white">Hair Extensions &amp; Wigs</Link></li>
                <li><Link href="/category/jewelry" className="hover:text-white">Jewelry</Link></li>
                <li><Link href="/category/accessories" className="hover:text-white">Accessories</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8e6e3f]">
                Client Care
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-[#d6cec2]">
                <li><Link href="/track" className="hover:text-white">Track Your Order</Link></li>
                <li><Link href="/shipping-policy" className="hover:text-white">Shipping Policy</Link></li>
                <li><Link href="/returns-policy" className="hover:text-white">Returns &amp; Exchanges</Link></li>
                <li><Link href="/faq" className="hover:text-white">FAQ &amp; Hair Care</Link></li>
                <li><Link href="/contact" className="hover:text-white">Contact Concierge</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8e6e3f]">
                House
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-[#d6cec2]">
                <li><Link href="/about" className="hover:text-white">About TRAMÉA</Link></li>
                <li><Link href="/account" className="hover:text-white">My Account</Link></li>
                <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
                <li><Link href="/admin" className="text-[#8e6e3f] hover:text-[#f7f4ef]">Operations Portal</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-[#2e2925] pt-8 text-xs text-[#9c9288] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} TRAMÉA. All rights reserved. Demo commerce build — sandbox payments only.</p>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9c9288]">Currency</span>
            <CurrencySelector dark compact />
          </div>
        </div>
      </div>
    </footer>
  );
}
