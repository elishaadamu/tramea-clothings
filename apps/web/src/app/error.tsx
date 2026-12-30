"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[TRAMÉA Error Boundary]", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center bg-[#f7f4ef] px-6 py-20 text-center">
      <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-[#a83823]">
        Temporary Interruption
      </p>
      <h1 className="mt-3 font-serif text-4xl font-normal text-[#161311]">
        We hit a brief pause.
      </h1>
      <p className="mt-3 max-w-md text-sm font-light leading-relaxed text-[#635a52]">
        Please try reloading this page. If it happens again, share the reference below with{" "}
        <a
          href="mailto:shop.trameaclothings@gmail.com"
          className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]"
        >
          shop.trameaclothings@gmail.com
        </a>
        .
      </p>
      {error.digest && (
        <p className="mt-4 rounded-md border border-[#d6cec2] bg-[#ede8df] px-3 py-1 font-mono text-[11px] text-[#2b241d]">
          Ref: {error.digest}
        </p>
      )}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="bg-[#161311] px-7 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6] transition hover:bg-[#a83823]"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="border border-[#161311] px-7 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#161311] transition hover:bg-[#ede8df]"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
