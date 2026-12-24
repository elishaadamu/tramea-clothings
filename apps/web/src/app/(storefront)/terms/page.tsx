import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms governing purchases, pricing, product care, accounts, and sandbox order disclosures on TRAMÉA.",
};

const SECTIONS = [
  {
    id: "eligibility",
    title: "1. Use of the Storefront",
    body: [
      "By accessing or ordering from TRAMÉA, you agree to provide accurate account, contact, and delivery information and to use this website solely for lawful personal shopping.",
      "You are responsible for maintaining the confidentiality of your login credentials and notifying us promptly if you suspect unauthorized access to your account.",
    ],
  },
  {
    id: "products-pricing",
    title: "2. Product Descriptions, Currency & Pricing",
    body: [
      "We strive to display garment colours, textures, jewelry finishes, and virgin hair lengths accurately. Minor variations may occur across individual screen calibrations and natural materials.",
      "Storefront prices may be shown in your detected or selected local currency for browsing convenience using live reference exchange rates. Unless otherwise noted at checkout, final order settlement is anchored in USD.",
      "All pricing, promotional codes, and inventory availability are subject to verification before order confirmation and dispatch. We reserve the right to cancel or refund any order affected by an obvious pricing error or stock exhaustion.",
    ],
  },
  {
    id: "orders-payments",
    title: "3. Orders, Verification & Payment Processing",
    body: [
      "Placing items in your shopping bag does not reserve stock. An order is confirmed only after payment has been verified server-side and a TRAMÉA order reference (for example, ORD-10001) is issued.",
      "To safeguard customers, we never store raw payment card numbers on our servers. All transactions are processed through encrypted payment channels.",
    ],
  },
  {
    id: "sandbox",
    title: "4. Sandbox / Demo Environment Notice",
    body: [
      "This storefront currently operates in sandbox/demo mode with test payment verification and simulated fulfilment. No real financial charges or physical dispatches are triggered while sandbox mode is active.",
    ],
  },
  {
    id: "shipping-returns",
    title: "5. Dispatch, Customs & Returns",
    body: [
      "Estimated transit windows begin once quality inspection and dispatch are completed. International shipments may be subject to destination taxes or import duties depending on local customs regulations.",
      "Eligible unworn pieces may be returned or exchanged within 14 calendar days of delivery in line with our Returns Policy. Hygiene-sealed intimates and altered hair extensions are excluded from return for health and safety reasons.",
    ],
  },
  {
    id: "reviews-content",
    title: "6. Verified Reviews & Intellectual Property",
    body: [
      "Product reviews may only be submitted by authenticated customers who have purchased the item. By posting a review, you grant TRAMÉA permission to display your feedback alongside the reviewed piece.",
      "All TRAMÉA branding, copy, editorial compositions, and original visual assets remain the intellectual property of TRAMÉA and may not be reproduced without written permission.",
    ],
  },
  {
    id: "changes-contact",
    title: "7. Updates & Contact",
    body: [
      "We may revise these Terms & Conditions as our catalog, payment methods, and services evolve. Updates take effect when published on this page.",
      "Questions regarding these terms may be sent to concierge@tramea.example or submitted via our Contact Concierge page.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <div className="grid gap-12 lg:grid-cols-12">
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-[#e5ded3] bg-[#fbf9f6] p-6 lg:sticky lg:top-24">
            <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#a83823]">
              Legal
            </p>
            <h1 className="mt-2 font-serif text-3xl font-normal text-[#161311] sm:text-4xl">
              Terms &amp; Conditions
            </h1>
            <p className="mt-2 text-xs font-light text-[#635a52]">
              Last updated: December 2026
            </p>

            <nav aria-label="Terms sections" className="mt-6 space-y-2 border-t border-[#e5ded3] pt-5 text-xs">
              {SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="block py-1 text-[#4f4740] transition hover:text-[#a83823]"
                >
                  {s.title}
                </a>
              ))}
            </nav>

            <div className="mt-6 border-t border-[#e5ded3] pt-4 text-xs text-[#635a52]">
              Related:{" "}
              <Link href="/privacy-policy" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
                Privacy Policy
              </Link>{" "}
              ·{" "}
              <Link href="/returns-policy" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
                Returns
              </Link>
            </div>
          </div>
        </aside>

        <article className="space-y-8 lg:col-span-8">
          <div className="rounded-xl border border-[#e5ded3] bg-white p-6 text-sm font-light leading-relaxed text-[#3f3833] sm:p-8">
            <p>
              Welcome to <strong className="font-medium text-[#161311]">TRAMÉA</strong>. These Terms &amp; Conditions govern your use of our storefront, customer accounts, orders, promotions, and product reviews. Please read them carefully before placing an order.
            </p>
          </div>

          {SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 rounded-xl border border-[#e5ded3] bg-white p-6 sm:p-8"
            >
              <h2 className="font-serif text-2xl font-normal text-[#161311]">
                {section.title}
              </h2>
              <div className="mt-4 space-y-3 text-sm font-light leading-[1.8] text-[#3f3833]">
                {section.body.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#dfd7cb] bg-[#f1ede6] p-6 text-xs text-[#4f4740]">
            <span>Need help understanding an order or policy?</span>
            <Link
              href="/contact"
              className="rounded-md bg-[#161311] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6] hover:bg-[#a83823]"
            >
              Contact Concierge
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
