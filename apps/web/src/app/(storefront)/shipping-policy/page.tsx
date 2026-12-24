import type { Metadata } from "next";
import Link from "next/link";
import { Truck, Globe, Clock, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Shipping Policy",
  description: "Worldwide tracked delivery timelines, rates, customs guidance, and order dispatch standards at TRAMÉA.",
};

export default function ShippingPolicyPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="border-b border-[#e5ded3] pb-8">
          <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#a83823]">
            Policies
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal text-[#161311] sm:text-5xl">
            Shipping &amp; Delivery
          </h1>
          <p className="mt-3 max-w-2xl text-sm font-light leading-relaxed text-[#635a52]">
            Every TRAMÉA order undergoes quality inspection prior to dispatch and ships with end-to-end tracking linked directly to your order number.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Clock, title: "1–3 Business Days", text: "Inspection & order preparation before courier pickup." },
            { icon: Truck, title: "Tracked Dispatch", text: "Monitor every milestone with your TRAMÉA order ID." },
            { icon: Globe, title: "Worldwide Reach", text: "International delivery across Africa, UK, EU, US & Canada." },
            { icon: ShieldCheck, title: "Protective Packing", text: "Carefully sealed to preserve garments, jewelry & hair lace." },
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

        <div className="overflow-hidden rounded-xl border border-[#e5ded3] bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#e5ded3] bg-[#f1ede6] text-[10px] uppercase tracking-[0.16em] text-[#635a52]">
              <tr>
                <th className="px-5 py-3.5 font-medium">Delivery Method</th>
                <th className="px-5 py-3.5 font-medium">Estimated Transit</th>
                <th className="px-5 py-3.5 font-medium">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece6dc] font-light text-[#3f3833]">
              <tr>
                <td className="px-5 py-4 font-medium text-[#161311]">Standard Tracked Courier</td>
                <td className="px-5 py-4">7–12 business days</td>
                <td className="px-5 py-4 tabular-nums">$12.00 flat (Free over $180)</td>
              </tr>
              <tr>
                <td className="px-5 py-4 font-medium text-[#161311]">Express Priority Air</td>
                <td className="px-5 py-4">3–5 business days</td>
                <td className="px-5 py-4 tabular-nums">$28.00 flat</td>
              </tr>
            </tbody>
          </table>
        </div>

        <section className="space-y-3 rounded-xl border border-[#e5ded3] bg-white p-6 text-sm font-light leading-[1.8] text-[#3f3833] sm:p-8">
          <h2 className="font-serif text-2xl font-normal text-[#161311]">
            Taxes, Duties &amp; Tracking
          </h2>
          <p>
            Applicable taxes vary by destination country and are clearly calculated at checkout before you confirm payment. For certain international destinations, local customs authorities may collect import duties upon arrival according to national thresholds.
          </p>
          <p>
            Once dispatched, you can check real-time progress anytime on our{" "}
            <Link href="/track" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
              Track Order
            </Link>{" "}
            page using your TRAMÉA order number (for example, <span className="font-mono text-xs">ORD-10001</span>) and checkout email.
          </p>
          <p>
            If a parcel arrives damaged or appears delayed beyond the estimated window, contact{" "}
            <span className="font-mono text-xs text-[#161311]">concierge@tramea.example</span> within 7 days of delivery or the expected arrival date so our team can assist promptly.
          </p>
        </section>
      </div>
    </div>
  );
}
