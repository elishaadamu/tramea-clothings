import React from "react";
import { StoreHeader } from "@/components/store-header";
import { StoreFooter } from "@/components/store-footer";
import { NewsletterModal } from "@/components/newsletter-modal";
import { PromoModal } from "@/components/promo-modal";
import { getStoreSettings } from "@/lib/store-data";

export const dynamic = "force-dynamic";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  let announcement = "Complimentary standard shipping on orders over $180 — Demo storefront";
  try {
    const settings = await getStoreSettings();
    if (settings?.announcementText) announcement = settings.announcementText;
  } catch {
    // Allow build or unseeded initial render cleanly
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#f7f4ef]">
      <StoreHeader announcementText={announcement} />
      <main className="min-w-0 flex-1">{children}</main>
      <StoreFooter />
      <NewsletterModal />
      <PromoModal />
    </div>
  );
}
