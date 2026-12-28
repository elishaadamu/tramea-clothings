import type { Metadata } from "next";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/500.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/jost/300.css";
import "@fontsource/jost/400.css";
import "@fontsource/jost/500.css";
import "@fontsource/jost/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./globals.css";
import { BRAND } from "@tramea/shared";
import { CartProvider } from "@/components/cart-provider";
import { CurrencyProvider } from "@/components/currency-provider";
import { AffinityProvider } from "@/components/affinity-provider";
import { StorePromoProvider } from "@/components/promo-context";
import { WishlistProvider } from "@/components/wishlist-provider";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: `${BRAND.name} — Ready-to-Wear, Intimates & Virgin Hair`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Contemporary women's clothing, silk and Chantilly lace lingerie, 100% virgin human hair extensions and wigs, and architectural accessories.",
  icons: {
    icon: "/brand/favicon.svg",
  },
  openGraph: {
    title: `${BRAND.name} — Editorial Women's Fashion`,
    description: "Composed silhouettes, intimates, virgin human hair & architectural accessories.",
    type: "website",
    siteName: BRAND.name,
    images: [{ url: "/images/hero-editorial.jpg", width: 1200, height: 675, alt: "TRAMÉA Editorial" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f7f4ef] text-[#161311] antialiased">
        <CurrencyProvider>
          <AffinityProvider>
            <StorePromoProvider>
              <WishlistProvider>
                <CartProvider>{children}</CartProvider>
              </WishlistProvider>
            </StorePromoProvider>
          </AffinityProvider>
        </CurrencyProvider>
      </body>
    </html>
  );
}
