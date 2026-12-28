import type { MetadataRoute } from "next";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const staticPaths = [
    "",
    "/shop",
    "/category/womens-clothing",
    "/category/lingerie-underwear",
    "/category/hair-extensions",
    "/category/jewelry",
    "/category/accessories",
    "/about",
    "/contact",
    "/faq",
    "/shipping-policy",
    "/returns-policy",
    "/privacy-policy",
    "/cookie-policy",
    "/accessibility",
    "/terms",
    "/track",
  ];

  let productEntries: MetadataRoute.Sitemap = [];
  try {
    const products = await db.product.findMany({
      where: { status: "ACTIVE" },
      select: { slug: true, updatedAt: true },
    });
    productEntries = products.map((p) => ({
      url: `${baseUrl}/product/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));
  } catch {
    productEntries = [];
  }

  return [
    ...staticPaths.map((p) => ({
      url: `${baseUrl}${p}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: p === "" ? 1.0 : 0.7,
    })),
    ...productEntries,
  ];
}
