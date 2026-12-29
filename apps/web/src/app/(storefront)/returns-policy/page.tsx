import type { Metadata } from "next";
import Link from "next/link";
import { LegalLayout, LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Returns, Exchanges & Refunds",
  description:
    "14-day return window, hygiene eligibility rules by category, damaged/defective item remedies, exchanges, refund timelines, and cancellation terms at TRAMÉA.",
};

const SECTIONS = [
  { id: "window", title: "1. 14-Day Return Window" },
  { id: "eligibility", title: "2. Eligibility by Product Category" },
  { id: "defective", title: "3. Damaged, Defective or Wrong Items" },
  { id: "exchanges", title: "4. Size & Variant Exchanges" },
  { id: "how-to", title: "5. How to Request a Return" },
  { id: "refunds", title: "6. Refunds, Timing & Currency Notes" },
  { id: "cancellations", title: "7. Order Cancellations" },
];

const ELIGIBILITY = [
  {
    category: "Ready-to-Wear & Clothing",
    status: "Eligible (14 Days)",
    detail: "Unworn, unwashed, unaltered, free of scent/makeup, with original hang tags intact.",
  },
  {
    category: "Jewelry & Accessories",
    status: "Eligible (14 Days)",
    detail: "Unused and returned in original pouches, cards, or protective packaging.",
  },
  {
    category: "Lingerie & Intimates",
    status: "Hygiene Seal Required",
    detail: "Returnable only if completely unworn with original hygiene seals and tamper tags unbroken.",
  },
  {
    category: "Virgin Hair & Lace Wigs",
    status: "Unaltered Only",
    detail: "Eligible only if unwashed, unbrushed, uncoloured, unstyled, with uncut lace and original ties/bands intact.",
  },
  {
    category: "Final Sale / Clearance",
    status: "Non-Returnable",
    detail: "Items explicitly marked Final Sale at checkout cannot be returned for change of mind (statutory defect rights still apply).",
  },
];

export default function ReturnsPolicyPage() {
  return (
    <LegalLayout
      eyebrow="Client Care & Policies"
      title="Returns & Refunds"
      activeHref="/returns-policy"
      sections={SECTIONS}
      summary="We want every piece you receive to feel effortless. Eligible unworn items may be returned or exchanged within 14 calendar days of confirmed delivery, subject to the hygiene and condition guidelines below. Nothing in this policy limits your mandatory statutory consumer rights."
    >
      <LegalSection id="window" title="1. 14-Day Return Window">
        <p>
          Return and exchange requests must be submitted within <strong className="font-medium text-[#161311]">14 calendar days</strong> of the carrier&apos;s confirmed delivery timestamp. Items must be shipped back promptly once return authorization is issued, preferably inside the original protective packaging.
        </p>
        <p>
          Unauthorized returns sent back without contacting concierge first may be delayed or refused upon arrival.
        </p>
      </LegalSection>

      <LegalSection id="eligibility" title="2. Eligibility by Product Category">
        <div className="grid gap-3.5 sm:grid-cols-2">
          {ELIGIBILITY.map((row) => (
            <div key={row.category} className="rounded-lg border border-[#e5ded3] bg-[#fbf9f6] p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-serif text-lg font-normal text-[#161311]">{row.category}</h3>
                <span className="shrink-0 rounded-full bg-[#efeae1] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[#2b241d]">
                  {row.status}
                </span>
              </div>
              <p className="mt-2 text-xs font-light leading-relaxed text-[#4f4740]">{row.detail}</p>
            </div>
          ))}
        </div>
      </LegalSection>

      <LegalSection id="defective" title="3. Damaged, Defective or Wrong Items">
        <p>
          If an order arrives damaged, faulty, missing a component, or incorrect (wrong size, colour, or piece), contact us within <strong className="font-medium text-[#161311]">7 calendar days</strong> of delivery with clear photographs of the item, tags, and outer shipping label.
        </p>
        <p>
          Upon verification, TRAMÉA will arrange either a complimentary replacement or a full refund including original shipping fees, and cover any required return freight.
        </p>
      </LegalSection>

      <LegalSection id="exchanges" title="4. Size & Variant Exchanges">
        <p>
          Direct exchanges are offered subject to live variant availability. If your preferred size, colour, or hair length is out of stock, we will offer store credit or a refund to your original payment method once your returned item passes inspection.
        </p>
      </LegalSection>

      <LegalSection id="how-to" title="5. How to Request a Return">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            Write to <a href="mailto:shop.trameaclothings@gmail.com" className="font-mono text-xs text-[#161311] underline underline-offset-2 hover:text-[#a83823]">shop.trameaclothings@gmail.com</a> or use our{" "}
            <Link href="/contact" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
              Contact Concierge
            </Link>{" "}
            form with your order reference (e.g., <span className="font-mono text-xs">ORD-10001</span>), affected item(s), and reason.
          </li>
          <li>Our team reviews eligibility and sends return authorization instructions and the designated return address within 1–2 business days.</li>
          <li>Pack the item securely with all tags and hygiene seals intact, and send it using a trackable courier service. Retain your drop-off receipt until inspection concludes.</li>
        </ol>
        <p className="text-xs text-[#635a52]">
          For change-of-mind returns, return postage is the customer&apos;s responsibility. Original outbound shipping fees are non-refundable unless the return is due to our error or a confirmed defect.
        </p>
      </LegalSection>

      <LegalSection id="refunds" title="6. Refunds, Timing & Currency Notes">
        <p>
          Once received, returns are inspected within 2–4 business days. Approved refunds are processed to your <strong className="font-medium text-[#161311]">original payment method</strong> within <strong className="font-medium text-[#161311]">5–10 business days</strong> (actual posting times vary by issuing bank or card network).
        </p>
        <p>
          Because settlement is anchored in USD, banks converting a refunded amount back into another currency may apply their own prevailing exchange rate; TRAMÉA cannot reimburse currency-fluctuation differences set by payment issuers.
        </p>
        <p>
          Items returned worn, washed, heavily scented, missing tags, or with altered lace/hygiene seals may be declined and sent back to the customer, or subject to a fair value deduction where permitted by law.
        </p>
      </LegalSection>

      <LegalSection id="cancellations" title="7. Order Cancellations">
        <p>
          Orders may be cancelled for a full refund prior to fulfilment dispatch. Once an order enters transit, cancellation is no longer possible and the parcel must be handled under the 14-day return procedure after delivery.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
