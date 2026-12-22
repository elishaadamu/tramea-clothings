import type { Metadata } from "next";

export const metadata: Metadata = { title: "FAQ & Hair Care" };

const FAQS = [
  {
    q: "How long does international shipping take?",
    a: "Standard tracked dispatch delivers within 7–12 business days. Express priority air takes 3–5 business days once your pieces clear quality inspection.",
  },
  {
    q: "Can TRAMÉA virgin human hair wigs and bundles be coloured or heat-styled?",
    a: "Yes. All our unprocessed virgin hair extensions are cuticle-aligned single-donor strands that lift cleanly up to #27 honey blonde and handle heat tools up to 210°C (410°F) with heat protectant.",
  },
  {
    q: "What is your lingerie and hair extension return policy?",
    a: "Ready-to-wear apparel may be returned unworn with tags within 14 days. For hygiene reasons, lingerie briefs and lace wigs must remain completely unworn, unwashed, and sealed with uncut lace and tamper tags intact.",
  },
  {
    q: "How do I track my order?",
    a: "Visit our Track Order page and enter your TRAMÉA reference number (for example ORD-10002) together with the email used at checkout.",
  },
  {
    q: "Are payments live on this demo website?",
    a: "No. This storefront runs strictly in sandbox/demo mode. Paystack and Flutterwave adapters are prepared for test keys only, and Demo Sandbox Checkout incurs zero real charge.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">Client Care</p>
      <h1 className="mt-2 font-serif text-4xl font-medium">Frequently Asked Questions</h1>
      <div className="mt-10 divide-y divide-[#d6cec2] border-y border-[#d6cec2]">
        {FAQS.map((item) => (
          <details key={item.q} className="group py-6">
            <summary className="cursor-pointer list-none font-serif text-xl font-medium text-[#161311] flex justify-between items-center">
              <span>{item.q}</span>
              <span className="font-mono text-sm text-[#a83823] group-open:hidden">+</span>
              <span className="font-mono text-sm text-[#a83823] hidden group-open:inline">−</span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-[#3f3833]">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
