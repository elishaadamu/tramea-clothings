"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatMoney } from "@tramea/shared";
import { OrderConfirmedArtwork } from "@tramea/ui";

function ConfirmContent() {
  const sp = useSearchParams();
  const orderParam = sp.get("order") ?? "";
  const reference = sp.get("reference") ?? sp.get("tx_ref") ?? "";
  const provider = sp.get("provider") ?? "DEMO_SANDBOX";

  const [state, setState] = useState<{
    status: "verifying" | "confirmed" | "error";
    orderNumber?: string;
    totalAmount?: string;
    currency?: string;
    isDemo?: boolean;
    error?: string;
  }>({ status: "verifying" });

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!reference) {
        setState({ status: "error", error: "Missing payment reference." });
        return;
      }
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, provider }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        orderNumber?: string;
        totalAmount?: string;
        currency?: string;
        isDemo?: boolean;
        error?: string;
      };
      if (!active) return;
      if (!res.ok || !data.verified) {
        setState({ status: "error", error: data.error ?? "Server-side verification failed." });
      } else {
        setState({
          status: "confirmed",
          orderNumber: data.orderNumber ?? orderParam,
          totalAmount: data.totalAmount,
          currency: data.currency ?? "USD",
          isDemo: data.isDemo,
        });
      }
    }
    void verify();
    return () => {
      active = false;
    };
  }, [reference, provider, orderParam]);

  return (
    <div className="mx-auto max-w-2xl px-6 py-20 text-center">
      {state.status === "verifying" && (
        <div className="border border-[#d6cec2] bg-white p-12">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e542e]">Server-Side Verification</p>
          <h1 className="mt-3 font-serif text-3xl font-medium">Confirming your payment...</h1>
          <p className="mt-3 text-sm text-[#635a52]">Please wait while we verify reference <span className="font-mono">{reference}</span>.</p>
        </div>
      )}
      {state.status === "error" && (
        <div className="border border-[#8b1e24] bg-[#f3e3e4] p-12">
          <h1 className="font-serif text-3xl font-medium text-[#8b1e24]">Verification Incomplete</h1>
          <p className="mt-3 text-sm text-[#3f3833]">{state.error}</p>
          <Link href="/cart" className="mt-7 inline-block bg-[#161311] px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef]">Return to Bag</Link>
        </div>
      )}
      {state.status === "confirmed" && (
        <div className="border border-[#d6cec2] bg-white p-10 sm:p-14 clip-corner-tr">
          <OrderConfirmedArtwork className="mx-auto h-28 w-28" />
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#2f5d46]">Payment Verified · Order Confirmed</p>
          <h1 className="mt-2 font-serif text-4xl font-medium">Thank you for your order.</h1>
          <p className="mt-4 font-mono text-lg font-semibold text-[#161311]">{state.orderNumber}</p>
          {state.totalAmount && (
            <p className="mt-1 font-mono text-sm text-[#635a52]">Total verified: {formatMoney(state.totalAmount, state.currency)}</p>
          )}
          {state.isDemo && (
            <p className="mt-5 bg-[#f5ebdc] px-4 py-2.5 text-xs text-[#7c4f0b]">
              DEMO SANDBOX ORDER — No real charge occurred. A sandbox confirmation email was logged for preview.
            </p>
          )}
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link href={`/track?order=${encodeURIComponent(state.orderNumber ?? "")}`} className="bg-[#a83823] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#8c2d1b]">Track Order</Link>
            <Link href="/shop" className="border border-[#161311] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#161311] hover:text-[#f7f4ef]">Continue Shopping</Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CheckoutConfirmPage() {
  return (
    <Suspense fallback={<div className="p-20 text-center text-sm text-[#635a52]">Loading verification...</div>}>
      <ConfirmContent />
    </Suspense>
  );
}
