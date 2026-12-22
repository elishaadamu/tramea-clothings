import type { Metadata } from "next";

export const metadata: Metadata = { title: "Returns Policy" };

export default function ReturnsPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-16 text-sm leading-relaxed text-[#3f3833] lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">Policies</p>
      <h1 className="font-serif text-4xl font-medium text-[#161311]">Returns &amp; Exchanges</h1>
      <p>We gladly accept returns or size exchanges on eligible items within <strong>14 calendar days</strong> of delivery.</p>
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Ready-to-Wear &amp; Accessories:</strong> Must be unworn, unwashed, and returned with original chamfered hang tag attached.</li>
        <li><strong>Lingerie &amp; Underwear:</strong> Briefs, bodysuits, and intimates must retain hygiene seals intact due to health standards.</li>
        <li><strong>Human Hair Extensions &amp; Wigs:</strong> Eligible only if completely unaltered, unwashed, uncoloured, with uncut lace and original tie bands intact.</li>
      </ul>
      <p>Approved refunds are returned to the original payment method within 5–10 business days of warehouse inspection. Contact <span className="font-mono">concierge@tramea.example</span> with your order reference to start a return.</p>
    </div>
  );
}
