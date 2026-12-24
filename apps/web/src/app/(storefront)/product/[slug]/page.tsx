import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@tramea/database";
import { getSessionContext } from "@/lib/auth";
import { getProductBySlug, queryStorefrontProducts } from "@/lib/store-data";
import { ProductDetailClient } from "@/components/product-detail-client";
import { ProductCard } from "@/components/product-card";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };
  return {
    title: product.title,
    description: product.subtitle ?? product.description.slice(0, 150),
    openGraph: {
      title: product.title,
      description: product.subtitle ?? product.description.slice(0, 150),
      images: product.images[0] ? [{ url: product.images[0].url }] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ color?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const product = await getProductBySlug(slug);
  if (!product || product.status !== "ACTIVE") notFound();

  const [related, session] = await Promise.all([
    queryStorefrontProducts({
      categorySlug: product.category.slug,
      pageSize: 5,
    }),
    getSessionContext(),
  ]);
  const relatedFiltered = related.items.filter((p) => p.id !== product.id).slice(0, 4);

  let reviewEligibility: "ELIGIBLE" | "SIGNED_OUT" | "NO_PURCHASE" | "ALREADY_REVIEWED" = "SIGNED_OUT";
  if (session) {
    const [existingReview, purchasedOrder] = await Promise.all([
      db.review.findFirst({
        where: { productId: product.id, userId: session.userId },
        select: { id: true },
      }),
      db.order.findFirst({
        where: {
          OR: [
            { userId: session.userId },
            { customerEmail: { equals: session.email, mode: "insensitive" } },
          ],
          status: { notIn: ["CANCELLED", "REFUNDED", "PENDING_PAYMENT"] },
          items: { some: { productId: product.id } },
        },
        select: { id: true },
      }),
    ]);
    if (existingReview) reviewEligibility = "ALREADY_REVIEWED";
    else if (purchasedOrder) reviewEligibility = "ELIGIBLE";
    else reviewEligibility = "NO_PURCHASE";
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    sku: product.sku,
    description: product.description,
    image: product.images.map((i) => i.url),
    offers: {
      "@type": "Offer",
      priceCurrency: product.baseCurrency,
      price: product.basePrice.toString(),
      availability: product.variants.some((v) => v.availabilityStatus !== "OUT_OF_STOCK")
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailClient
        product={{
          id: product.id,
          sku: product.sku,
          slug: product.slug,
          title: product.title,
          subtitle: product.subtitle,
          description: product.description,
          categoryName: product.category.name,
          categorySlug: product.category.slug,
          sizeGuideType: product.sizeGuideType,
          specifications: (product.specifications as Record<string, string>) ?? {},
          images: product.images.map((i) => ({
            id: i.id,
            url: i.url,
            altText: i.altText,
            variantColor: i.variantColor ?? null,
          })),
          initialColor: sp.color ?? null,
          reviewEligibility,
          variants: product.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            title: v.title,
            size: v.size,
            color: v.color,
            colorHex: v.colorHex,
            length: v.length,
            price: v.price.toString(),
            compareAtPrice: v.compareAtPrice?.toString() ?? null,
            currency: v.currency,
            availabilityStatus: v.availabilityStatus,
            stock: v.inventory?.localStock ?? 0,
          })),
          reviews: product.reviews.map((r) => ({
            id: r.id,
            authorName: r.authorName,
            rating: r.rating,
            title: r.title,
            body: r.body,
            verifiedPurchase: r.verifiedPurchase,
            createdAt: r.createdAt.toISOString(),
          })),
        }}
      />

      {relatedFiltered.length > 0 && (
        <section className="border-t border-[#d6cec2] bg-[#ede8df]">
          <div className="mx-auto max-w-[1400px] px-6 py-16 lg:px-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
              Complete the Silhouette
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium">You May Also Like</h2>
            <div className="mt-8 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:gap-6 lg:grid-cols-4">
              {relatedFiltered.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
