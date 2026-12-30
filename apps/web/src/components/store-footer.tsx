import React from "react";
import Link from "next/link";
import { TrameaIcon } from "@tramea/ui";
import { NewsletterForm } from "./newsletter-form";
import { CurrencySelector } from "./currency-provider";
import { CookiePreferencesButton } from "./cookie-consent-banner";

export function StoreFooter() {
  return (
    <footer className="border-t border-[#2b2622] bg-[#161311] text-[#f7f4ef]">
      <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <TrameaIcon className="h-8 w-8" inverse />
              <span className="font-serif text-3xl font-normal tracking-[0.2em]">TRAMÉA</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm font-light leading-relaxed text-[#bfb7ae]">
              Effortless women&apos;s ready-to-wear, mulberry silk intimates, unprocessed virgin human hair, sculptural jewelry, and accessories — delivered worldwide.
            </p>
            <div className="mt-6">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#b89a6a]">
                New Arrival Updates
              </p>
              <NewsletterForm dark />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8 lg:pl-12">
            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#b89a6a]">
                Collections
              </h3>
              <ul className="mt-4 space-y-3 text-sm font-light text-[#dcd5cb]">
                <li><Link href="/shop" className="hover:text-white">Shop All</Link></li>
                <li><Link href="/category/womens-clothing" className="hover:text-white">Women&apos;s Clothing</Link></li>
                <li><Link href="/category/lingerie-underwear" className="hover:text-white">Lingerie &amp; Intimates</Link></li>
                <li><Link href="/category/hair-extensions" className="hover:text-white">Hair Extensions &amp; Wigs</Link></li>
                <li><Link href="/category/jewelry" className="hover:text-white">Jewelry</Link></li>
                <li><Link href="/category/accessories" className="hover:text-white">Accessories</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#b89a6a]">
                Client Care
              </h3>
              <ul className="mt-4 space-y-3 text-sm font-light text-[#dcd5cb]">
                <li><Link href="/track" className="hover:text-white">Track Your Order</Link></li>
                <li><Link href="/shipping-policy" className="hover:text-white">Shipping Policy</Link></li>
                <li><Link href="/returns-policy" className="hover:text-white">Returns &amp; Exchanges</Link></li>
                <li><Link href="/faq" className="hover:text-white">FAQ &amp; Hair Care</Link></li>
                <li><Link href="/contact" className="hover:text-white">Contact Concierge</Link></li>
                <li><a href="mailto:shop.trameaclothings@gmail.com" className="break-all hover:text-white">shop.trameaclothings@gmail.com</a></li>
                <li><Link href="/unsubscribe" className="hover:text-white">Email Preferences</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#b89a6a]">
                House
              </h3>
              <ul className="mt-4 space-y-3 text-sm font-light text-[#dcd5cb]">
                <li><Link href="/about" className="hover:text-white">About TRAMÉA</Link></li>
                <li><Link href="/account" className="hover:text-white">My Account</Link></li>
                <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
                <li><Link href="/cookie-policy" className="hover:text-white">Cookie Policy</Link></li>
                <li><Link href="/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
                <li><Link href="/accessibility" className="hover:text-white">Accessibility</Link></li>
                <li><CookiePreferencesButton className="hover:text-white" /></li>
                <li><Link href="/admin" className="text-[#b89a6a] hover:text-[#f7f4ef]">Operations Portal</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-[#2b2622] pt-8 text-xs font-light text-[#a2988d] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} TRAMÉA — TRAMEA CLOTHINGS BUSINESSES (CAC BN 10096488). All rights reserved. Demo commerce build — sandbox payments only.</p>
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-[0.16em] text-[#a2988d]">Currency</span>
            <CurrencySelector dark compact />
          </div>
        </div>
      </div>
    </footer>
  );
}
