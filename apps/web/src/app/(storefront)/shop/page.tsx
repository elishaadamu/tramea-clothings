import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop All",
  description: "Explore TRAMÉA women's clothing, silk lingerie, unprocessed virgin hair extensions, and accessories.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; min?: string; max?: string; stock?: string; page?: string }>;
}) {
  const sp = await searchParams;
  return (
    <CatalogView
      title="All Pieces"
      description="Our full curated wardrobe — tailored suiting, mulberry silk intimates, virgin human hair bundles and wigs, and sculpted brass accessories."
      searchParams={sp}
    />
  );
}
