import type { Metadata } from "next";

export const metadata: Metadata = { title: "Shipping Policy" };

export default function ShippingPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-16 text-sm leading-relaxed text-[#3f3833] lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">Policies</p>
      <h1 className="font-serif text-4xl font-medium text-[#161311]">Shipping Policy</h1>
      <p>Every order is inspected, folded in acid-free limestone tissue, and sealed inside signature matte obsidian packaging prior to dispatch. Processing generally takes 1–3 business days.</p>
      <div className="border border-[#d6cec2] bg-white p-6">
        <h2 className="font-semibold text-[#161311]">Delivery Tiers &amp; Rates</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li><strong>Standard Tracked Courier:</strong> 7–12 business days — $12.00 flat rate (complimentary on orders over $180).</li>
          <li><strong>Express Priority Air:</strong> 3–5 business days — $28.00 flat rate with priority customs routing.</li>
        </ul>
      </div>
      <p>You will receive a tracking reference linked to your TRAMÉA order ID as soon as dispatch is confirmed. Any destination import duties are displayed or handled according to local customs regulations.</p>
    </div>
  );
}
