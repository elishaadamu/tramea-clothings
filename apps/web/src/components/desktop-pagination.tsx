"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const DESKTOP_PAGE_SIZE = 20;

export function getPageRange(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export function DesktopPagination({
  currentPage,
  totalItems,
  pageSize = DESKTOP_PAGE_SIZE,
  onPageChange,
}: {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalItems);
  const pages = getPageRange(safePage, totalPages);

  return (
    <nav
      aria-label="Desktop pagination"
      className="mt-12 hidden items-center justify-between gap-4 border-t border-[#e5ded3] pt-7 lg:flex"
    >
      <p className="text-xs font-light tabular-nums text-[#635a52]">
        Showing <span className="font-normal text-[#161311]">{startIdx + 1}–{endIdx}</span> of{" "}
        <span className="font-normal text-[#161311]">{totalItems}</span> pieces · Page{" "}
        <span className="font-normal text-[#161311]">{safePage}</span> of {totalPages}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
          className="inline-flex h-9 items-center gap-1.5 border border-[#d6cec2] bg-white px-3.5 text-[11px] font-normal uppercase tracking-[0.14em] text-[#161311] transition hover:border-[#161311] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.4} />
          Prev
        </button>

        {pages.map((entry, idx) =>
          entry === "ellipsis" ? (
            <span
              key={`ellipsis-${idx}`}
              aria-hidden="true"
              className="inline-flex h-9 w-8 items-center justify-center text-xs text-[#786f66]"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-current={entry === safePage ? "page" : undefined}
              className={`inline-flex h-9 min-w-[36px] items-center justify-center border px-2.5 text-xs tabular-nums transition ${
                entry === safePage
                  ? "border-[#161311] bg-[#161311] text-[#fbf9f6]"
                  : "border-[#d6cec2] bg-white text-[#161311] hover:border-[#161311]"
              }`}
            >
              {entry}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
          className="inline-flex h-9 items-center gap-1.5 border border-[#d6cec2] bg-white px-3.5 text-[11px] font-normal uppercase tracking-[0.14em] text-[#161311] transition hover:border-[#161311] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.4} />
        </button>
      </div>
    </nav>
  );
}
