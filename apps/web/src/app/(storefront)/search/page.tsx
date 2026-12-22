import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search Results",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; min?: string; max?: string; stock?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  return (
    <CatalogView
      title={q ? `Results for "${q}"` : "Search Catalog"}
      description={q ? `Showing TRAMÉA pieces matching "${q}".` : "Search across clothing, intimates, virgin hair, and accessories."}
      searchParams={sp}
    />
  );
}
