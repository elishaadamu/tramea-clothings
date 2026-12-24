import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "FAQ & Hair Care",
  description: "Answers on shipping, sizing, virgin human hair care, returns, currencies, and data privacy at TRAMÉA.",
};

const FAQ_GROUPS = [
  {
    heading: "Orders, Shipping & Tracking",
    items: [
      {
        q: "How long does international shipping take?",
        a: "Processing takes 1–3 business days. Standard tracked dispatch delivers in 7–12 business days ($12 flat, complimentary over $180). Express priority air delivers in 3–5 business days ($28 flat).",
      },
      {
        q: "How do I track my order?",
        a: "Visit Track Order and enter your TRAMÉA reference number (for example ORD-10002) together with the email used at checkout.",
      },
    ],
  },
  {
    heading: "Virgin Hair Care & Fit",
    items: [
      {
        q: "Can TRAMÉA virgin human hair wigs and bundles be coloured or heat-styled?",
        a: "Yes. Cuticle-aligned virgin strands handle gentle heat styling up to 210°C (410°F) with heat protectant and lift cleanly with professional toning care.",
      },
      {
        q: "What is your lingerie and hair extension return policy?",
        a: "Ready-to-wear and jewelry may be returned unworn with tags within 14 days. For hygiene reasons, intimates and lace wigs must remain completely unworn, unwashed, and sealed with uncut lace and tamper tags intact.",
      },
    ],
  },
  {
    heading: "Privacy, Security & Payments",
    items: [
      {
        q: "Is my personal data safe on TRAMÉA?",
        a: "Yes. Passwords are hashed cryptographically, session cookies are HttpOnly and origin-scoped, raw card numbers are never stored on our servers, and we never sell personal data. You can also manage or reject optional browsing cookies anytime via Cookie Preferences in the footer.",
      },
      {
        q: "How are prices displayed in my currency?",
        a: "We automatically detect your country to display approximate prices in your local currency using live reference FX rates (falling back to USD if your country is not yet listed). You can also switch currencies in the footer or your Account Dashboard.",
      },
      {
        q: "Are payments live on this demo website?",
        a: "No. This storefront currently runs in sandbox/demo mode with test-only payment verification and zero real charges.",
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-10">
        <div className="border-b border-[#e5ded3] pb-8">
          <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#a83823]">
            Client Care
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal text-[#161311] sm:text-5xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-3 text-sm font-light text-[#635a52]">
            Clear answers on delivery, care, returns, currencies, and how we protect your information.
          </p>
        </div>

        {FAQ_GROUPS.map((group) => (
          <section key={group.heading}>
            <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.2em] text-[#8e6e3f]">
              {group.heading}
            </h2>
            <div className="divide-y divide-[#e5ded3] rounded-xl border border-[#e5ded3] bg-white px-6">
              {group.items.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-xl font-normal text-[#161311]">
                    <span>{item.q}</span>
                    <span className="shrink-0 font-mono text-sm text-[#a83823] group-open:hidden">
                      +
                    </span>
                    <span className="hidden shrink-0 font-mono text-sm text-[#a83823] group-open:inline">
                      −
                    </span>
                  </summary>
                  <p className="mt-3 text-sm font-light leading-[1.75] text-[#4f4740]">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#dfd7cb] bg-[#f1ede6] p-6 text-xs text-[#4f4740]">
          <span>Still have a question about sizing, hair care, or an order?</span>
          <Link
            href="/contact"
            className="rounded-md bg-[#161311] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6] hover:bg-[#a83823]"
          >
            Contact Concierge
          </Link>
        </div>
      </div>
    </div>
  );
}
