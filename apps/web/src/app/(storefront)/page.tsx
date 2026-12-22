import React from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { EditorialFacetBackdrop, FacetDivider } from "@tramea/ui";
import { getStorefrontCategories, queryStorefrontProducts } from "@/lib/store-data";
import { ProductCard } from "@/components/product-card";
import { NewsletterForm } from "@/components/newsletter-form";

export const dynamic = "force-dynamic";

const TESTIMONIALS = [
  {
    quote:
      "The Sable Trench Dress arrived pressed inside a matte obsidian box and drapes like bespoke tailoring. Every seam feels deliberate.",
    author: "Zainab Balogun",
    location: "Lagos",
    piece: "Sable Belted Trench Dress",
  },
  {
    quote:
      "I have worn HD lace units for years and TRAMÉA's Body Wave melted straight onto my hairline with zero shedding after three washes.",
    author: "Chioma Eze",
    location: "London",
    piece: "Body Wave 13×4 HD Lace Wig",
  },
  {
    quote:
      "Silk and Chantilly lace that genuinely breathes under summer linen. Easily my favorite intimates discovery of the year.",
    author: "Camille Laurent",
    location: "Paris",
    piece: "Soraia Silk & Lace Bralette Set",
  },
];

const LOOKBOOK_TILES = [
  { src: "/images/cat-clothing.jpg", label: "Tailored Evenings", href: "/category/womens-clothing" },
  { src: "/images/cat-lingerie.jpg", label: "Silk Foundations", href: "/category/lingerie-underwear" },
  { src: "/images/hr-bone-straight.jpg", label: "Mirror Straight", href: "/category/hair-extensions" },
  { src: "/images/cat-accessories.jpg", label: "Brass & Twill", href: "/category/accessories" },
  { src: "/images/cl-ivory-blazer.jpg", label: "Limestone Suiting", href: "/product/verve-single-breasted-blazer" },
  { src: "/images/hr-deep-wave.jpg", label: "Virgin Bundles", href: "/product/deep-wave-bundle-trio" },
];

export default async function HomePage() {
  const [categories, newArrivals, bestsellers, hairCollection, featured] = await Promise.all([
    getStorefrontCategories(),
    queryStorefrontProducts({ isNewArrival: true, pageSize: 4 }),
    queryStorefrontProducts({ isBestseller: true, pageSize: 4 }),
    queryStorefrontProducts({ categorySlug: "hair-extensions", pageSize: 4 }),
    queryStorefrontProducts({ isFeatured: true, pageSize: 3 }),
  ]);

  return (
    <div>
      {/* 3. PREMIUM EDITORIAL HERO SECTION */}
      <section className="relative overflow-hidden bg-[#ede8df]">
        <div className="relative min-h-[580px] w-full lg:min-h-[700px]">
          <img
            src="/images/hero-editorial.jpg"
            alt="TRAMÉA Editorial — Sable Belted Trench Dress in terracotta wool-silk"
            className="h-full w-full object-cover object-[70%_18%] absolute inset-0"
          />

          {/* Solid editorial scrim panel (zero gradients!) for guaranteed AAA legibility on left negative space */}
          <div className="relative z-10 mx-auto flex min-h-[580px] max-w-[1400px] items-center px-6 py-16 lg:min-h-[700px] lg:px-10">
            <div className="relative max-w-xl bg-[#f7f4ef]/95 p-8 sm:p-11 border border-[#d6cec2] clip-corner-tr">
              {/* Geometric facet accent corner */}
              <svg viewBox="0 0 60 60" className="absolute right-0 top-0 h-14 w-14" aria-hidden="true">
                <polygon points="0,0 60,0 60,60" fill="#a83823" />
                <polygon points="0,0 16,0 60,44 60,60" fill="#8e6e3f" opacity="0.6" />
              </svg>

              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83823]">
                Edition 04 · Architectural Poise
              </p>
              <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.06] tracking-[-0.01em] text-[#161311] sm:text-6xl">
                Composed in silk, tailored in <em className="italic text-[#a83823]">stone.</em>
              </h1>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-[#3f3833] sm:text-base">
                Women&apos;s ready-to-wear, Chantilly silk intimates, unprocessed virgin human hair, and mitered brass accessories crafted for enduring movement.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-2.5 bg-[#161311] px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] transition hover:bg-[#a83823]"
                >
                  Shop Collection
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/category/hair-extensions"
                  className="inline-flex items-center gap-2 border border-[#161311] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#161311] transition hover:bg-[#161311] hover:text-[#f7f4ef]"
                >
                  Virgin Hair Salon
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-6 border-t border-[#d6cec2] pt-5 text-[11px] uppercase tracking-[0.12em] text-[#635a52]">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 text-[#8e6e3f]" /> Tracked Worldwide
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#8e6e3f]" /> 14-Day Returns
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <FacetDivider topColor="#ede8df" bottomColor="#f7f4ef" accent />

      {/* 4. SHOP BY CATEGORY */}
      <section className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
              Four Pillars
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium sm:text-5xl">Shop by Category</h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 border-b border-[#161311] pb-1 text-xs font-semibold uppercase tracking-[0.14em] hover:border-[#a83823] hover:text-[#a83823]"
          >
            View All Pieces <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="group relative flex flex-col overflow-hidden border border-[#d6cec2] bg-[#ede8df] clip-corner-tr"
            >
              <div className="relative aspect-[3/4] overflow-hidden">
                <img
                  src={cat.imageUrl ?? "/images/cat-clothing.jpg"}
                  alt={cat.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-[#161311]/90 p-5 text-[#f7f4ef]">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-medium tracking-wide">{cat.name}</h3>
                    <ArrowRight className="h-4 w-4 text-[#8e6e3f] transition group-hover:translate-x-1" />
                  </div>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#b7afa6]">
                    {cat._count.products} pieces
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. NEW ARRIVALS */}
      <section className="border-y border-[#d6cec2] bg-[#ede8df]">
        <div className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
                Just Released
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium sm:text-5xl">New Arrivals</h2>
            </div>
            <Link
              href="/shop?sort=newest"
              className="inline-flex items-center gap-2 border-b border-[#161311] pb-1 text-xs font-semibold uppercase tracking-[0.14em] hover:border-[#a83823] hover:text-[#a83823]"
            >
              Shop New In <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {newArrivals.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 6. BESTSELLERS */}
      <section className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
              Client Signatures
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium sm:text-5xl">Bestsellers</h2>
          </div>
          <Link
            href="/shop?sort=bestseller"
            className="inline-flex items-center gap-2 border-b border-[#161311] pb-1 text-xs font-semibold uppercase tracking-[0.14em] hover:border-[#a83823] hover:text-[#a83823]"
          >
            View Icons <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {bestsellers.items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 7. FEATURED COLLECTION SPLIT */}
      <section className="mx-auto max-w-[1400px] px-6 pb-20 lg:px-10">
        <div className="grid border border-[#d6cec2] bg-white lg:grid-cols-12">
          <div className="relative min-h-[420px] lg:col-span-7">
            <img
              src="/images/cl-ivory-blazer.jpg"
              alt="Limestone Suiting Featured Edit"
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="flex flex-col justify-center p-8 sm:p-12 lg:col-span-5">
            <span className="inline-flex w-fit items-center gap-2 bg-[#ede8df] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6e542e] clip-facet-badge">
              <Sparkles className="h-3 w-3" /> Curated Edit
            </span>
            <h2 className="mt-5 font-serif text-3xl font-medium leading-tight sm:text-4xl">
              The Limestone &amp; Cinnabar Capsule
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#635a52]">
              Crisp tropical wool suiting layered over bias matte satin, paired with sculpted brass accents and our signature matte obsidian mailers.
            </p>
            <div className="mt-8 space-y-3 border-t border-[#d6cec2] pt-6">
              {featured.items.map((p) => (
                <Link
                  key={p.id}
                  href={`/product/${p.slug}`}
                  className="flex items-center justify-between text-sm hover:text-[#a83823]"
                >
                  <span>{p.title}</span>
                  <span className="font-mono text-xs tabular-nums">${p.basePrice}</span>
                </Link>
              ))}
            </div>
            <Link
              href="/category/womens-clothing"
              className="mt-8 inline-flex w-fit items-center gap-2 bg-[#161311] px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823]"
            >
              Explore Capsule <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. PROMOTIONAL CAMPAIGN BANNER (Solid facets, zero gradients) */}
      <section className="relative overflow-hidden bg-[#161311] text-[#f7f4ef]">
        <EditorialFacetBackdrop className="pointer-events-none absolute inset-0 h-full w-full" />
        <div className="relative mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 px-6 py-20 lg:flex-row lg:items-center lg:px-10">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8e6e3f]">
              Private Privilege
            </p>
            <h2 className="mt-3 font-serif text-4xl font-medium sm:text-5xl">
              Ten percent off your first atelier dispatch.
            </h2>
            <p className="mt-4 text-sm text-[#d6cec2]">
              Apply code <span className="border border-[#8e6e3f] bg-[#211d1a] px-2 py-0.5 font-mono text-xs font-semibold text-[#f7f4ef]">ATELIER10</span> on orders of $100 or more at checkout, or <span className="font-mono text-xs">HAIR15</span> on virgin hair extensions above $180.
            </p>
          </div>
          <Link
            href="/shop"
            className="clip-chamfer-sm bg-[#a83823] px-9 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] transition hover:bg-[#8c2d1b]"
          >
            Redeem at Checkout
          </Link>
        </div>
      </section>

      {/* 9. HAIR EXTENSION COLLECTION SPOTLIGHT */}
      <section className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
                100% Virgin Human Hair
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium sm:text-5xl">
                Cuticle-Aligned Salon Craft.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#635a52]">
                Single-donor unprocessed bundles, 13×4 and 13×6 Swiss HD transparent lace frontals, and effortless glueless closure wigs stored inside humidity-controlled satin pouches.
              </p>
              <Link
                href="/category/hair-extensions"
                className="mt-7 inline-flex items-center gap-2 border border-[#161311] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] hover:bg-[#161311] hover:text-[#f7f4ef]"
              >
                Shop All Hair <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-4">
              <img src="/images/hr-bone-straight.jpg" alt="Bone Straight Lace Wig" className="aspect-[3/4] w-full object-cover clip-corner-tr" />
              <img src="/images/hr-deep-wave.jpg" alt="Deep Wave Virgin Bundles" className="aspect-[3/4] w-full object-cover clip-corner-bl" />
            </div>
          </div>
          <div className="lg:col-span-7 grid gap-6 sm:grid-cols-2">
            {hairCollection.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      <FacetDivider topColor="#f7f4ef" bottomColor="#ede8df" />

      {/* 10. CUSTOMER TESTIMONIALS */}
      <section className="bg-[#ede8df]">
        <div className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
              Client Reflections
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium sm:text-4xl">Worn Across Continents</h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <figure key={t.author} className="border border-[#d6cec2] bg-[#f7f4ef] p-8 flex flex-col justify-between clip-corner-tr">
                <blockquote className="font-serif text-xl italic leading-relaxed text-[#161311]">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 border-t border-[#d6cec2] pt-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#161311]">
                    {t.author} · <span className="text-[#635a52]">{t.location}</span>
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#6e542e]">{t.piece}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 11. NEWSLETTER BAND */}
      <section className="border-y border-[#d6cec2] bg-[#f7f4ef]">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 px-6 py-16 lg:flex-row lg:items-center lg:px-10">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
              The Private List
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium">First access to small-batch drops.</h2>
            <p className="mt-2 text-sm text-[#635a52]">
              Seasonal lookbooks, restock alerts on virgin hair lengths, and quiet client invitations.
            </p>
          </div>
          <NewsletterForm />
        </div>
      </section>

      {/* 12. SOCIAL / EDITORIAL LOOKBOOK GRID */}
      <section className="mx-auto max-w-[1400px] px-6 py-20 lg:px-10">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">
              @tramea.atelier
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium">In the Frame</h2>
          </div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#635a52]">
            Lagos · London · Paris
          </p>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {LOOKBOOK_TILES.map((tile) => (
            <Link
              key={tile.label}
              href={tile.href}
              className="group relative aspect-[3/4] overflow-hidden bg-[#ede8df]"
            >
              <img
                src={tile.src}
                alt={tile.label}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-x-0 bottom-0 bg-[#161311]/80 px-3 py-2 text-[10px] font-medium uppercase tracking-[0.12em] text-[#f7f4ef] opacity-0 transition group-hover:opacity-100">
                {tile.label}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
