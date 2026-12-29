import React from "react";
import { StoreHeader } from "@/components/store-header";
import { StoreFooter } from "@/components/store-footer";
import { NewsletterModal } from "@/components/newsletter-modal";
import { PromoModal } from "@/components/promo-modal";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { NewProductModal } from "@/components/new-product-modal";
import { StoreChatbot } from "@/components/store-chatbot";

export const dynamic = "force-dynamic";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#f7f4ef]">
      <StoreHeader />
      <main className="min-w-0 flex-1">{children}</main>
      <StoreFooter />
      <NewsletterModal />
      <PromoModal />
      <NewProductModal />
      <CookieConsentBanner />
      <StoreChatbot />
    </div>
  );
}
