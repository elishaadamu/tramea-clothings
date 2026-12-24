"use client";

import React, { useState } from "react";

export function NewsletterForm({ dark = false }: { dark?: boolean }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "loading" | "ok" | "err"; msg?: string }>({
    kind: "idle",
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus({ kind: "loading" });
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: dark ? "footer" : "homepage" }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setStatus({ kind: "err", msg: data.error ?? "Subscription failed." });
      } else {
        setEmail("");
        try {
          window.localStorage.setItem("tramea_newsletter_subscribed", "1");
        } catch {
          // Ignore storage errors
        }
        setStatus({ kind: "ok", msg: data.message ?? "You are on the list." });
      }
    } catch {
      setStatus({ kind: "err", msg: "Network error — please try again." });
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          aria-label="Email address for newsletter"
          className={`flex-1 border px-4 py-3 text-sm focus:outline-none ${
            dark
              ? "border-[#2e2925] bg-[#211d1a] text-[#f7f4ef] placeholder:text-[#9c9288] focus:border-[#8e6e3f]"
              : "border-[#b5aa9a] bg-white text-[#161311] placeholder:text-[#635a52] focus:border-[#161311]"
          }`}
        />
        <button
          type="submit"
          disabled={status.kind === "loading"}
          className="bg-[#a83823] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] transition hover:bg-[#8c2d1b] disabled:opacity-60"
        >
          {status.kind === "loading" ? "Joining..." : "Subscribe"}
        </button>
      </div>
      {status.kind === "ok" && (
        <p className={`mt-2 text-xs ${dark ? "text-[#d6c4a4]" : "text-[#2b241d]"}`}>{status.msg}</p>
      )}
      {status.kind === "err" && (
        <p className={`mt-2 text-xs ${dark ? "text-[#e9a3a6]" : "text-[#8b1e24]"}`}>{status.msg}</p>
      )}
    </form>
  );
}
