import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { EditorialFacetBackdrop } from "@tramea/ui";
import { queryStorefrontProducts } from "@/lib/store-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "About TRAMÉA" };

export default async function AboutPage() {
  const latest = await queryStorefrontProducts({ sort: "newest", pageSize: 1 });
  const editorialProduct = latest.items[0] ?? null;

  return (
    <div>
      <section className="relative overflow-hidden bg-[#161311] py-24 text-[#f7f4ef]">
        <EditorialFacetBackdrop className="pointer-events-none absolute inset-0 h-full w-full" />
        <div className="relative mx-auto max-w-[1100px] px-6 lg:px-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8e6e3f]">
            The House
          </p>
          <h1 className="mt-3 max-w-2xl font-serif text-5xl font-medium leading-tight">
            Named for the weft thread that holds silhouette and light together.
          </h1>
          <p className="mt-6 max-w-xl text-sm leading-relaxed text-[#d6cec2]">
            Derived from the textile term <em>trame</em>, TRAMÉA curates architectural women&apos;s ready-to-wear, mulberry silk intimates, unprocessed virgin human hair, and sculptural accessories for clients across Lagos, London, Paris, and beyond.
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
              className="aspect-[3/4] w-full object-cover clip-corner-tr"
            />
          ) : (
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#161311] clip-corner-tr">
              <EditorialFacetBackdrop className="pointer-events-none absolute inset-0 h-full w-full" />
            </div>
          )}
        </div>
        <div className="flex flex-col justify-center space-y-6">
          <h2 className="font-serif text-3xl font-medium">Zero excess, deliberate craft.</h2>
          <p className="text-sm leading-relaxed text-[#3f3833]">
            Every piece enters our catalog against three standards: enduring drape, tactile integrity against skin, and thoughtful geometry. Whether selecting a tailored wool blazer or a 13×4 Swiss HD lace wig, our packaging protects every detail inside matte obsidian rigid boxes and acid-free limestone tissue.
          </p>
          <div className="grid grid-cols-2 gap-6 border-t border-[#d6cec2] pt-6">
            <div>
              <p className="font-mono text-2xl font-semibold text-[#a83823]">04</p>
              <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[#635a52]">Core Pillars</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#a83823]">100%</p>
              <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[#635a52]">Cuticle-Aligned Virgin Hair</p>
            </div>
          </div>
          <Link href="/shop" className="inline-flex w-fit bg-[#161311] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823]">
            Explore Collection
          </Link>
        </div>
      </section>
    </div>
  );
}
