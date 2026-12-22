import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@tramea/database";
import { CatalogView } from "@/components/catalog-view";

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
  const category = await db.category.findFirst({ where: { slug, isActive: true } });
  if (!category) notFound();

  return (
    <CatalogView
      title={category.name}
      description={category.description ?? ""}
      categorySlug={category.slug}
      bannerImage={category.imageUrl ?? undefined}
      searchParams={sp}
    />
  );
}
