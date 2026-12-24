import type { Metadata } from "next";
import Link from "next/link";
import { Lock, ShieldCheck, EyeOff } from "lucide-react";
import { CookiePreferencesButton } from "@/components/cookie-consent-banner";

export const metadata: Metadata = {
  title: "Privacy & Cookie Policy",
  description: "How TRAMÉA protects customer data, handles cookies and local personalization preferences, and respects your privacy rights.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="border-b border-[#e5ded3] pb-8">
          <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#a83823]">
            Legal &amp; Data Protection
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal text-[#161311] sm:text-5xl">
            Privacy &amp; Cookie Policy
          </h1>
          <p className="mt-2 text-xs font-light text-[#635a52]">
            Last updated: December 2026
          </p>

          {/* 3 Clear Trust Commitments */}
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Lock,
                title: "Encrypted Sessions",
                text: "Passwords are cryptographically hashed and session cookies are HttpOnly and origin-scoped.",
              },
              {
                icon: ShieldCheck,
                title: "Zero Stored Raw Cards",
                text: "We never store raw card numbers on our servers. Payment verification happens strictly server-side.",
              },
              {
                icon: EyeOff,
                title: "Never Sold to Brokers",
                text: "Your email, addresses, and browsing history are never sold or traded to third-party advertisers.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="rounded-xl border border-[#e5ded3] bg-[#fbf9f6] p-5"
              >
                <Icon className="h-5 w-5 text-[#8e6e3f]" strokeWidth={1.4} />
                <h2 className="mt-3 text-xs font-medium uppercase tracking-[0.14em] text-[#161311]">
                  {title}
                </h2>
                <p className="mt-1.5 text-xs font-light leading-relaxed text-[#635a52]">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>

        <section className="space-y-3 rounded-xl border border-[#e5ded3] bg-white p-6 text-sm font-light leading-[1.8] text-[#3f3833] sm:p-8">
          <h2 className="font-serif text-2xl font-normal text-[#161311]">
            1. Information We Collect
          </h2>
          <p>We collect only the details necessary to deliver your shopping experience:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li><strong className="font-medium text-[#161311]">Account &amp; Contact Details:</strong> Name, email address, optional phone number, and profile photo you choose to add.</li>
            <li><strong className="font-medium text-[#161311]">Delivery Addresses &amp; Orders:</strong> Shipping addresses, selected variants, order totals, and tracking updates.</li>
            <li><strong className="font-medium text-[#161311]">Newsletter Preferences:</strong> Only if you explicitly subscribe; every email includes a one-click unsubscribe link.</li>
            <li><strong className="font-medium text-[#161311]">Optional Local Personalization:</strong> If permitted, your browser stores recent product interactions locally so we can surface pieces you care about across pages.</li>
          </ul>
        </section>

        <section className="space-y-4 rounded-xl border border-[#e5ded3] bg-white p-6 text-sm font-light leading-[1.8] text-[#3f3833] sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-normal text-[#161311]">
              2. Cookies &amp; Browser Storage
            </h2>
            <CookiePreferencesButton className="rounded-md border border-[#161311] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#161311] transition hover:bg-[#161311] hover:text-[#fbf9f6]" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[#e5ded3] bg-[#faf7f2] p-4">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#161311]">
                Strictly Essential
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4f4740]">
                Required for authentication sessions, your shopping bag, fraud prevention, and saving your cookie consent choice. These cannot be disabled because the storefront needs them to operate safely.
              </p>
            </div>
            <div className="rounded-lg border border-[#e5ded3] bg-[#faf7f2] p-4">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#161311]">
                Optional Personalization
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4f4740]">
                Stored solely inside your browser (`localStorage`) to remember recently explored items and elevate relevant pieces. Choosing <strong>Reject Optional</strong> stops collection and clears stored browsing history immediately.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-[#e5ded3] bg-white p-6 text-sm font-light leading-[1.8] text-[#3f3833] sm:p-8">
          <h2 className="font-serif text-2xl font-normal text-[#161311]">
            3. Your Privacy Rights &amp; Data Deletion
          </h2>
          <p>
            You may access, update, or remove your saved profile details, addresses, and email subscription status anytime from your{" "}
            <Link href="/account" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
              Account Dashboard
            </Link>{" "}
            or our{" "}
            <Link href="/unsubscribe" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
              Email Preferences
            </Link>{" "}
            page.
          </p>
          <p>
            To request a full export or permanent deletion of your account data, email{" "}
            <span className="font-mono text-xs text-[#161311]">concierge@tramea.example</span> from the email address associated with your account.
          </p>
        </section>
      </div>
    </div>
  );
}
