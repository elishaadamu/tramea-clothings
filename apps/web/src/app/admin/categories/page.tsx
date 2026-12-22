import React from "react";
import { db } from "@tramea/database";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const categories = await db.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Categories</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((c) => (
          <div key={c.id} className="border border-[#d6cec2] bg-white">
            <img src={c.imageUrl ?? "/images/cat-clothing.jpg"} alt={c.name} className="aspect-[16/10] w-full object-cover" />
            <div className="p-4">
              <p className="font-mono text-[10px] text-[#635a52]">/{c.slug}</p>
              <h2 className="mt-1 font-semibold">{c.name}</h2>
              <p className="mt-1 text-xs text-[#635a52]">{c._count.products} products</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
