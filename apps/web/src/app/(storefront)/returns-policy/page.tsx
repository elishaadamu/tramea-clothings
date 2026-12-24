import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Returns & Exchanges",
  description: "14-day return and exchange eligibility across clothing, lingerie, virgin human hair, jewelry, and accessories at TRAMÉA.",
};

const ELIGIBILITY = [
  {
    category: "Ready-to-Wear & Clothing",
    status: "Eligible (14 Days)",
    detail: "Must be unworn, unwashed, free of perfume/makeup, with original hang tags intact.",
  },
  {
    category: "Jewelry & Accessories",
    status: "Eligible (14 Days)",
    detail: "Must be unused and returned inside original pouches or protective packaging.",
  },
  {
    category: "Lingerie & Intimates",
    status: "Sealed Only",
    detail: "For hygiene reasons, briefs, bodysuits, and intimates are returnable only with unbroken hygiene seals.",
  },
  {
    category: "Virgin Hair & Lace Wigs",
    status: "Unaltered Only",
    detail: "Eligible only if completely unwashed, uncoloured, uncut lace, with original ties and bands intact.",
  },
];

export default function ReturnsPolicyPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="border-b border-[#e5ded3] pb-8">
          <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#a83823]">
            Policies
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal text-[#161311] sm:text-5xl">
            Returns &amp; Exchanges
          </h1>
          <p className="mt-3 max-w-2xl text-sm font-light leading-relaxed text-[#635a52]">
            We gladly accept returns or size exchanges on eligible unworn pieces within <strong className="font-medium text-[#161311]">14 calendar days</strong> of confirmed delivery.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {ELIGIBILITY.map((row) => (
            <div key={row.category} className="rounded-xl border border-[#e5ded3] bg-white p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-serif text-xl font-normal text-[#161311]">{row.category}</h2>
                <span className="shrink-0 rounded-full bg-[#efeae1] px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[#2b241d]">
                  {row.status}
                </span>
              </div>
              <p className="mt-3 text-xs font-light leading-relaxed text-[#4f4740]">{row.detail}</p>
            </div>
          ))}
        </div>

        <section className="space-y-4 rounded-xl border border-[#e5ded3] bg-white p-6 text-sm font-light leading-[1.8] text-[#3f3833] sm:p-8">
          <h2 className="font-serif text-2xl font-normal text-[#161311]">
            How to Request a Return
          </h2>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Email <span className="font-mono text-xs text-[#161311]">concierge@tramea.example</span> or message us through our{" "}
              <Link href="/contact" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
                Contact Concierge
              </Link>{" "}
              page with your order reference (e.g. <span className="font-mono text-xs">ORD-10001</span>) and reason.
            </li>
            <li>Our team will confirm eligibility and share return instructions within 1–2 business days.</li>
            <li>Once the parcel passes inspection, approved refunds are issued to your original payment method within <strong className="font-medium text-[#161311]">5–10 business days</strong>.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}
