"use client";

import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  _count: { products: number };
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [openCreate, setOpenCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImg, setNewImg] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function load() {
    const res = await fetch("/api/admin/categories");
    if (res.ok) {
      const d = (await res.json()) as { categories: CategoryRow[] };
      setCategories(d.categories);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName, description: newDesc, imageUrl: newImg }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) setMsg({ kind: "err", text: d.error ?? "Failed to create category" });
    else {
      setNewName("");
      setNewDesc("");
      setNewImg("");
      setOpenCreate(false);
      setMsg({ kind: "ok", text: "Category created." });
      await load();
    }
  }

  async function updateCategory(id: string, patch: Partial<CategoryRow>) {
    setMsg(null);
    const res = await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) setMsg({ kind: "err", text: d.error ?? "Failed to update category" });
    else {
      setMsg({ kind: "ok", text: "Category updated." });
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Categories</h1>
          <p className="text-xs text-[#635a52]">
            Customize storefront category names, descriptions, banner image URLs, sort order, and visibility.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpenCreate((v) => !v)}
          className="inline-flex items-center gap-2 bg-[#161311] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f7f4ef] hover:bg-[#a83823]"
        >
          <Plus className="h-3.5 w-3.5" /> New Category
        </button>
      </div>

      {msg && (
        <div
          className={`border px-4 py-2.5 text-xs ${
            msg.kind === "err"
              ? "border-[#8b1e24] bg-[#f3e3e4] text-[#8b1e24]"
              : "border-[#2b241d] bg-[#efeae1] text-[#2b241d]"
          }`}
        >
          {msg.text}
        </div>
      )}

      {openCreate && (
        <form onSubmit={createCategory} className="grid gap-3 border border-[#161311] bg-white p-5 sm:grid-cols-3">
          <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Category name" className="border border-[#b5aa9a] px-3 py-2 text-xs" />
          <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Short description" className="border border-[#b5aa9a] px-3 py-2 text-xs" />
          <input value={newImg} onChange={(e) => setNewImg(e.target.value)} placeholder="Banner image URL (optional)" className="border border-[#b5aa9a] px-3 py-2 text-xs" />
          <button type="submit" className="w-fit bg-[#a83823] px-5 py-2 text-[11px] font-semibold uppercase text-white">
            Create Category
          </button>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {categories.map((c) => (
          <CategoryEditorCard key={c.id} category={c} onSave={updateCategory} />
        ))}
      </div>
    </div>
  );
}

function CategoryEditorCard({
  category,
  onSave,
}: {
  category: CategoryRow;
  onSave: (id: string, patch: Partial<CategoryRow>) => Promise<void>;
}) {
  const [name, setName] = useState(category.name);
  const [desc, setDesc] = useState(category.description ?? "");
  const [imageUrl, setImageUrl] = useState(category.imageUrl ?? "");
  const [sortOrder, setSortOrder] = useState(String(category.sortOrder));
  const [isActive, setIsActive] = useState(category.isActive);

  return (
    <div className="border border-[#d6cec2] bg-white p-4 space-y-3 text-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] text-[#635a52]">/{category.slug} · {category._count.products} products</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px]">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Visible
        </label>
      </div>
      {imageUrl && !imageUrl.startsWith("/images/cat-") ? (
        <img src={imageUrl} alt={name} referrerPolicy="no-referrer" className="aspect-[16/7] w-full border border-[#d6cec2] object-cover bg-[#ede8df]" />
      ) : (
        <div className="flex aspect-[16/7] w-full items-center justify-center border border-[#d6cec2] bg-[#ede8df] text-[10px] uppercase tracking-[0.14em] text-[#635a52]">
          Uses newest active product image automatically
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-3">
        <input value={name} onChange={(e) => setName(e.target.value)} className="border border-[#b5aa9a] px-2.5 py-1.5 sm:col-span-2" placeholder="Name" />
        <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="border border-[#b5aa9a] px-2.5 py-1.5 font-mono" placeholder="Order" />
      </div>
      <textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" className="w-full border border-[#b5aa9a] px-2.5 py-1.5" />
      <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Custom banner image URL (leave blank to auto-use product photo)" className="w-full border border-[#b5aa9a] px-2.5 py-1.5 font-mono text-[11px]" />
      <div className="flex items-center justify-between pt-1">
        {imageUrl && imageUrl.startsWith("/images/cat-") && (
          <button type="button" onClick={() => setImageUrl("")} className="text-[10px] font-semibold text-[#8b1e24] hover:underline">
            Clear old mockup URL
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            void onSave(category.id, {
              name,
              description: desc || null,
              imageUrl: imageUrl || null,
              sortOrder: Number(sortOrder) || 0,
              isActive,
            })
          }
          className="ml-auto bg-[#161311] px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#a83823]"
        >
          Save Category
        </button>
      </div>
    </div>
  );
}
