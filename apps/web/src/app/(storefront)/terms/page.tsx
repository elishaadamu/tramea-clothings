import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-16 text-sm leading-relaxed text-[#3f3833] lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">Legal</p>
      <h1 className="font-serif text-4xl font-medium text-[#161311]">Terms &amp; Conditions</h1>
      <p>All product descriptions, pricing, and availability shown on TRAMÉA are subject to confirmation prior to shipment. Orders are confirmed only after server-side payment verification completes.</p>
      <p><strong>Demo Environment Notice:</strong> This repository instance operates in sandbox/demo mode with mock supplier fulfilment and test-only payment processing. No binding financial transactions or physical shipments are created from demo orders.</p>
    </div>
  );
}
