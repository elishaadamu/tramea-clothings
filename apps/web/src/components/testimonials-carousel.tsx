"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";

export interface TestimonialItem {
  id: string;
  authorName: string;
  rating: number;
  body: string;
  productTitle: string;
  productHref: string;
  imageUrl?: string | null;
  isSample?: boolean;
}

export function TestimonialsCarousel({
  items,
  hasRealReviews,
  averageRating,
}: {
  items: TestimonialItem[];
  hasRealReviews: boolean;
  averageRating: string;
}) {
  const [index, setIndex] = useState(0);

  if (items.length === 0) return null;

  const safeIdx = ((index % items.length) + items.length) % items.length;
  const current = items[safeIdx]!;

  function goPrev() {
    setIndex((prev) => (prev - 1 + items.length) % items.length);
  }

  function goNext() {
    setIndex((prev) => (prev + 1) % items.length);
  }

  return (
    <section
      className="border-y border-[#e5ded3] bg-[#f1ede6]"
      aria-label="Customer testimonials"
    >
      <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 sm:py-20 lg:px-10">
        {/* Top Heading Row */}
        <div className="flex flex-col items-start justify-between gap-4 border-b border-[#dfd7cb] pb-6 md:flex-row md:items-end">
          <div>
            <div
              className="inline-flex items-center gap-1 text-[#8e6e3f]"
              aria-label={`${averageRating} out of 5 rating`}
            >
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="h-3.5 w-3.5 fill-[#8e6e3f]" strokeWidth={1.2} />
              ))}
              <span className="ml-2 text-xs font-normal tracking-wide text-[#3f3833]">
                {hasRealReviews
                  ? `${averageRating} / 5 Verified Client Rating`
                  : `${averageRating} / 5 Illustrative Rating`}
              </span>
            </div>
            <h2 className="mt-2 font-serif text-3xl font-normal text-[#161311] sm:text-4xl">
              What Our Clients Say
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {!hasRealReviews && (
              <span className="mr-2 rounded-full border border-[#d6cec2] bg-[#fbf9f6] px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#786f66]">
                Sample Stories
              </span>
            )}
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous testimonial"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#d6cec2] bg-[#fbf9f6] text-[#161311] transition hover:border-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6]"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next testimonial"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#d6cec2] bg-[#fbf9f6] text-[#161311] transition hover:border-[#161311] hover:bg-[#161311] hover:text-[#fbf9f6]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Active Editorial Portrait-Quote Card */}
        <div className="mt-10 grid items-center gap-8 md:grid-cols-12 md:gap-12">
          <div className="md:col-span-4">
            <Link
              href={current.productHref}
              className="group block overflow-hidden rounded-2xl border border-[#dfd7cb] bg-white p-3"
            >
              {current.imageUrl ? (
                <div className="flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-xl bg-[#fbf9f6]">
                  <img
                    src={current.imageUrl}
                    alt={current.productTitle}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
              ) : (
                <div className="flex aspect-[4/5] w-full items-center justify-center rounded-xl bg-[#181412] text-center text-[#fbf9f6]">
                  <p className="font-serif text-3xl font-normal tracking-[0.12em]">TRAMÉA</p>
                </div>
              )}
            </Link>
          </div>

          <div className="md:col-span-8">
            <p
              aria-hidden="true"
              className="font-serif text-7xl leading-none text-[#8e6e3f]"
            >
              &ldquo;
            </p>

            <div className="mt-1 flex items-center gap-1 text-[#8e6e3f]">
              {Array.from({ length: current.rating }).map((_, idx) => (
                <Star key={idx} className="h-4 w-4 fill-[#8e6e3f]" strokeWidth={1.2} />
              ))}
              {current.isSample ? (
                <span className="ml-2 text-[10px] uppercase tracking-[0.16em] text-[#786f66]">
                  Sample Review
                </span>
              ) : (
                <span className="ml-2 text-[10px] uppercase tracking-[0.16em] text-[#2b241d]">
                  Verified Purchase
                </span>
              )}
            </div>

            <blockquote className="mt-5 max-w-2xl font-serif text-2xl font-normal italic leading-[1.45] text-[#161311] sm:text-3xl">
              {current.body}
            </blockquote>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#dfd7cb] pt-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#161311]">
                  {current.authorName}
                </p>
                <Link
                  href={current.productHref}
                  className="mt-1 inline-block text-xs font-light text-[#8e6e3f] underline underline-offset-4 hover:text-[#161311]"
                >
                  {current.productTitle}
                </Link>
              </div>

              {/* Pagination Indicators */}
              <div className="flex items-center gap-2" aria-label="Select testimonial">
                {items.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setIndex(idx)}
                    aria-label={`View testimonial ${idx + 1} of ${items.length}`}
                    aria-current={idx === safeIdx ? "true" : undefined}
                    className={`h-2 rounded-full transition-all ${
                      idx === safeIdx
                        ? "w-7 bg-[#161311]"
                        : "w-2 bg-[#c9bfae] hover:bg-[#8e6e3f]"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {!hasRealReviews && (
          <p className="mt-6 text-[11px] font-light text-[#786f66]">
            Illustrative stories shown until verified buyer reviews are published from delivered orders.
          </p>
        )}
      </div>
    </section>
  );
}
