import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@tramea/database";
import { CatalogView } from "@/components/catalog-view";
import { ensureCoreCategories } from "@/lib/core-categories";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = await db.category.findFirst({ where: { slug } });
  if (!cat) return { title: "Collection" };
  return {
    title: cat.name,
    description: cat.description ?? `Shop ${cat.name} at TRAMÉA.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; sort?: string; min?: string; max?: string; stock?: string; page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  if (slug === "jewelry") await ensureCoreCategories();
  const category = await db.category.findFirst({
    where: { slug, isActive: true },
    include: {
      products: {
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  });
  if (!category) notFound();

  const liveBanner = category.products[0]?.images[0]?.url ?? undefined;
  const isMockAsset = Boolean(category.imageUrl && category.imageUrl.startsWith("/images/cat-"));

  return (
    <CatalogView
      title={category.name}
      description={category.description ?? ""}
      categorySlug={category.slug}
      bannerImage={liveBanner ?? (isMockAsset ? undefined : category.imageUrl ?? undefined)}
      searchParams={sp}
    />
  );
}
