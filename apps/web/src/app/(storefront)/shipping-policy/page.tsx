import type { Metadata } from "next";
import Link from "next/link";
import { Truck, Globe, Clock, ShieldCheck } from "lucide-react";
import { LegalLayout, LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Shipping & Delivery Policy",
  description:
    "Processing times, shipping tiers, regional delivery estimates, customs duties, split shipments, tracking, and damaged-parcel claims at TRAMÉA.",
};

const SECTIONS = [
  { id: "processing", title: "1. Order Processing & Dispatch" },
  { id: "tiers", title: "2. Shipping Methods & Rates" },
  { id: "regions", title: "3. Estimated Regional Transit Windows" },
  { id: "customs", title: "4. Taxes, Duties & Import Clearance" },
  { id: "addresses", title: "5. Address Accuracy & Split Shipments" },
  { id: "tracking", title: "6. Order Tracking" },
  { id: "issues", title: "7. Delays, Lost & Damaged Parcels" },
];

export default function ShippingPolicyPage() {
  return (
    <LegalLayout
      eyebrow="Client Care & Policies"
      title="Shipping & Delivery"
      activeHref="/shipping-policy"
      sections={SECTIONS}
      summary="Every TRAMÉA order is carefully inspected before dispatch and shipped with tracked courier updates linked directly to your order number. Please review our processing times, estimated transit windows, and customs terms below before completing checkout."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Clock, title: "1–3 Business Days", text: "Quality inspection & preparation before carrier pickup." },
          { icon: Truck, title: "Tracked Dispatch", text: "Follow milestones anytime using your order ID." },
          { icon: Globe, title: "Worldwide Reach", text: "Africa, UK, EU, US, Canada & global destinations." },
          { icon: ShieldCheck, title: "Protective Packing", text: "Carefully sealed for garments, jewelry & hair lace." },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-xl border border-[#e5ded3] bg-[#fbf9f6] p-5">
            <Icon className="h-5 w-5 text-[#8e6e3f]" strokeWidth={1.4} />
            <h2 className="mt-3 text-xs font-medium uppercase tracking-[0.14em] text-[#161311]">
              {title}
            </h2>
            <p className="mt-1.5 text-xs font-light leading-relaxed text-[#635a52]">{text}</p>
          </div>
        ))}
      </div>

      <LegalSection id="processing" title="1. Order Processing & Dispatch">
        <p>
          Orders are prepared and inspected within <strong className="font-medium text-[#161311]">1–3 business days</strong> (Monday–Friday, excluding public holidays) after server-side payment verification completes.
        </p>
        <p>
          During seasonal launches, holiday peaks, or customs surges, processing may take an additional 1–2 business days. Estimated delivery timelines begin once the carrier scans your parcel for departure.
        </p>
      </LegalSection>

      <LegalSection id="tiers" title="2. Shipping Methods & Rates">
        <div className="overflow-x-auto rounded-lg border border-[#e5ded3]">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#e5ded3] bg-[#f1ede6] text-[10px] uppercase tracking-[0.14em] text-[#635a52]">
              <tr>
                <th className="px-4 py-3 font-medium">Method</th>
                <th className="px-4 py-3 font-medium">Estimated Transit</th>
                <th className="px-4 py-3 font-medium">Rate (USD Base)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece6dc]">
              <tr>
                <td className="px-4 py-3.5 font-medium text-[#161311]">Standard Tracked Courier</td>
                <td className="px-4 py-3.5">7–12 business days</td>
                <td className="px-4 py-3.5 tabular-nums">$12.00 flat (Complimentary over $180)</td>
              </tr>
              <tr>
                <td className="px-4 py-3.5 font-medium text-[#161311]">Express Priority Air</td>
                <td className="px-4 py-3.5">3–5 business days</td>
                <td className="px-4 py-3.5 tabular-nums">$28.00 flat</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[#635a52]">
          Free standard shipping thresholds apply to the post-discount merchandise subtotal prior to taxes.
        </p>
      </LegalSection>

      <LegalSection id="regions" title="3. Estimated Regional Transit Windows">
        <div className="overflow-x-auto rounded-lg border border-[#e5ded3]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e5ded3] bg-[#f1ede6] text-[10px] uppercase tracking-[0.14em] text-[#635a52]">
              <tr>
                <th className="px-4 py-3 font-medium">Region</th>
                <th className="px-4 py-3 font-medium">Standard Tracked</th>
                <th className="px-4 py-3 font-medium">Express Air</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece6dc]">
              <tr><td className="px-4 py-3 font-medium text-[#161311]">Nigeria &amp; West Africa</td><td className="px-4 py-3">7–14 business days</td><td className="px-4 py-3">4–7 business days</td></tr>
              <tr><td className="px-4 py-3 font-medium text-[#161311]">United Kingdom &amp; Europe</td><td className="px-4 py-3">7–12 business days</td><td className="px-4 py-3">3–5 business days</td></tr>
              <tr><td className="px-4 py-3 font-medium text-[#161311]">United States &amp; Canada</td><td className="px-4 py-3">7–12 business days</td><td className="px-4 py-3">3–5 business days</td></tr>
              <tr><td className="px-4 py-3 font-medium text-[#161311]">South Africa, UAE &amp; Rest of World</td><td className="px-4 py-3">9–15 business days</td><td className="px-4 py-3">4–7 business days</td></tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[#635a52]">
          All windows above are good-faith estimates and exclude unexpected customs holds, remote-area courier surcharges, or force majeure disruptions.
        </p>
      </LegalSection>

      <LegalSection id="customs" title="4. Taxes, Duties & Import Clearance">
        <p>
          Applicable estimated taxes are calculated according to the delivery country at checkout before you confirm payment. For international shipments, destination customs authorities may separately assess import duties, VAT, or brokerage handling fees upon arrival (DDU — Delivered Duty Unpaid, unless expressly marked duty-paid at checkout).
        </p>
        <p>
          Recipients are responsible for completing required customs clearance and paying any local import charges. Parcels refused at customs or abandoned for unpaid duties may be returned to sender or destroyed by authorities; any eligible refund will deduct original shipping, return freight, and unrecoverable customs fees.
        </p>
      </LegalSection>

      <LegalSection id="addresses" title="5. Address Accuracy & Split Shipments">
        <p>
          Please verify street numbers, apartment/unit details, postal codes, and a reachable phone number before placing an order. Express couriers generally cannot deliver to PO Boxes or military APO/FPO addresses.
        </p>
        <p>
          To ensure timely delivery, multi-item orders spanning different categories (for example, ready-to-wear alongside virgin human hair) may arrive in <strong className="font-medium text-[#161311]">separate tracked parcels</strong> at no extra shipping cost to you.
        </p>
        <p>
          If you notice an address error after checkout, contact concierge immediately. Once a parcel leaves inspection, we cannot guarantee rerouting, and re-delivery charges may apply if returned as undeliverable.
        </p>
      </LegalSection>

      <LegalSection id="tracking" title="6. Order Tracking">
        <p>
          Track your order anytime on our{" "}
          <Link href="/track" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
            Track Order
          </Link>{" "}
          page using your TRAMÉA reference (e.g., <span className="font-mono text-xs">ORD-10001</span>) and the email entered at checkout. Tracking events may take 24–72 hours after label creation to show initial carrier scans.
        </p>
      </LegalSection>

      <LegalSection id="issues" title="7. Delays, Lost & Damaged Parcels">
        <p>
          If a parcel arrives visibly damaged, missing items, or shows no tracking movement for more than 10 business days past its estimated window, write to{" "}
          <a href="mailto:shop.trameaclothings@gmail.com" className="font-mono text-xs text-[#161311] underline underline-offset-2 hover:text-[#a83823]">shop.trameaclothings@gmail.com</a>{" "}
          within <strong className="font-medium text-[#161311]">7 calendar days</strong> of delivery (or expected arrival) with your order number and clear photographs of the outer box, shipping label, and affected piece so we can investigate with the carrier and arrange a replacement or refund.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
