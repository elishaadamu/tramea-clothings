import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { queryStorefrontProducts } from "@/lib/store-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "About TRAMÉA" };

export default async function AboutPage() {
  const latest = await queryStorefrontProducts({ sort: "newest", pageSize: 1 });
  const editorialProduct = latest.items[0] ?? null;

  return (
    <div>
      <section className="border-b border-[#2e2925] bg-[#161311] py-24 text-[#f7f4ef]">
        <div className="mx-auto max-w-[1100px] px-6 lg:px-10">
          <p className="text-[10px] font-normal uppercase tracking-[0.26em] text-[#b89a6a]">
            The House
          </p>
          <h1 className="mt-3 max-w-2xl font-serif text-4xl font-normal leading-tight sm:text-5xl">
            Named for the weft thread that holds silhouette and light together.
          </h1>
          <p className="mt-6 max-w-xl text-sm font-light leading-[1.85] text-[#d6cec2]">
            Derived from the textile term <em>trame</em>, TRAMÉA curates contemporary women&apos;s ready-to-wear, delicate silk intimates, unprocessed virgin human hair, sculptural jewelry, and accessories for clients across Lagos, London, Paris, and beyond.
          </p>
        </div>
      </section>
      <section className="mx-auto grid max-w-[1100px] gap-12 px-6 py-20 md:grid-cols-2 lg:px-10">
        <div>
          {editorialProduct ? (
            <img
              src={editorialProduct.primaryImage}
              alt={editorialProduct.title}
              referrerPolicy="no-referrer"
              className="aspect-[3/4] w-full bg-[#f1ede6] object-cover"
            />
          ) : (
            <div className="flex aspect-[3/4] w-full items-center justify-center bg-[#f1ede6] text-center">
              <p className="font-serif text-2xl font-normal text-[#161311]">TRAMÉA</p>
            </div>
          )}
        </div>
        <div className="flex flex-col justify-center space-y-6">
          <h2 className="font-serif text-3xl font-normal">Quiet elegance, deliberate craft.</h2>
          <p className="text-sm font-light leading-[1.85] text-[#3f3833]">
            Every piece enters our collection against three standards: effortless drape, comfort against skin, and enduring finish. Whether selecting a tailored blazer, silk intimates, fine jewelry, or a virgin hair wig, every order is dispatched with transparent tracking.
          </p>
          <div className="grid grid-cols-2 gap-6 border-t border-[#e5ded3] pt-6">
            <div>
              <p className="font-serif text-3xl font-normal text-[#a83823]">05</p>
              <p className="mt-1 text-[11px] font-light uppercase tracking-[0.16em] text-[#635a52]">Core Collections</p>
            </div>
            <div>
              <p className="font-serif text-3xl font-normal text-[#a83823]">100%</p>
              <p className="mt-1 text-[11px] font-light uppercase tracking-[0.16em] text-[#635a52]">Cuticle-Aligned Virgin Hair</p>
            </div>
          </div>
          <Link href="/shop" className="inline-flex w-fit bg-[#161311] px-8 py-3.5 text-[11px] font-normal uppercase tracking-[0.2em] text-[#fbf9f6] transition hover:bg-[#a83823]">
            Explore Collection
          </Link>
        </div>
      </section>
    </div>
  );
}
