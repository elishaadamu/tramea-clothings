import type { Metadata } from "next";
import Link from "next/link";
import { LegalLayout, LegalSection } from "@/components/legal-layout";
import { CookiePreferencesButton } from "@/components/cookie-consent-banner";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "Complete inventory of the cookies and browser storage keys used by TRAMÉA, why each is used, how long it lasts, and how to manage or reject optional storage.",
};

const SECTIONS = [
  { id: "what-are-cookies", title: "1. What Cookies & Browser Storage Are" },
  { id: "inventory", title: "2. Exact Storage & Cookie Inventory" },
  { id: "no-ads", title: "3. Third-Party Advertising Pixels" },
  { id: "manage", title: "4. Managing or Withdrawing Consent" },
];

const COOKIE_ROWS = [
  {
    name: "better-auth session cookies",
    type: "Cookie (HttpOnly)",
    category: "Essential",
    purpose: "Maintains your authenticated sign-in session securely against CSRF and tampering.",
    duration: "Session / rolling expiry",
  },
  {
    name: "tramea_consent / tramea_consent_v1",
    type: "Cookie + localStorage",
    category: "Essential",
    purpose: "Remembers whether you accepted or rejected optional personalization storage.",
    duration: "1 year",
  },
  {
    name: "tramea_currency & tramea_currency_manual",
    type: "Cookie + localStorage",
    category: "Preference",
    purpose: "Stores your display currency if you manually override automatic country-based detection.",
    duration: "1 year (or until reset)",
  },
  {
    name: "tramea_affinity_v1",
    type: "localStorage",
    category: "Optional Personalization",
    purpose: "Remembers pieces you clicked, viewed, saved, or added to bag inside this browser to tailor recommendations. Cleared instantly if you reject optional cookies.",
    duration: "7-day half-life decay",
  },
  {
    name: "tramea_newsletter_subscribed",
    type: "localStorage",
    category: "Preference",
    purpose: "Prevents showing the newsletter signup invitation again after you subscribe.",
    duration: "Persistent until cleared",
  },
  {
    name: "tramea_newsletter_dismissed_at / tramea_promo_dismissed_at / tramea_new_modal_dismissed_at / tramea_new_modal_index",
    type: "localStorage",
    category: "Preference",
    purpose: "Enforces respectful cooldown timers so pop-up invitations do not repeatedly interrupt browsing and cycles which new arrival appears.",
    duration: "2–4 hour cooldowns",
  },
];

export default function CookiePolicyPage() {
  return (
    <LegalLayout
      eyebrow="Legal & Privacy"
      title="Cookie Policy"
      activeHref="/cookie-policy"
      sections={SECTIONS}
      summary="This Cookie Policy explains every cookie and browser storage entry TRAMÉA sets on your device, why it exists, how long it remains active, and how you can accept, customize, or reject optional personalization at any time."
    >
      <LegalSection id="what-are-cookies" title="1. What Cookies & Browser Storage Are">
        <p>
          Cookies are small text files stored by your browser when you visit a website. <code className="font-mono text-xs">localStorage</code> is a similar on-device storage area that stays strictly inside your browser without being transmitted on every HTTP request.
        </p>
      </LegalSection>

      <LegalSection id="inventory" title="2. Exact Storage & Cookie Inventory">
        <div className="overflow-x-auto rounded-lg border border-[#e5ded3]">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-[#e5ded3] bg-[#f1ede6] text-[10px] uppercase tracking-[0.14em] text-[#635a52]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Mechanism</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Purpose</th>
                <th className="px-4 py-3 font-medium">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece6dc]">
              {COOKIE_ROWS.map((row) => (
                <tr key={row.name}>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#161311]">{row.name}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{row.type}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="rounded-full bg-[#efeae1] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] text-[#2b241d]">
                      {row.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 leading-relaxed">{row.purpose}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-[#635a52]">{row.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection id="no-ads" title="3. Third-Party Advertising Pixels">
        <p>
          At present, TRAMÉA does <strong className="font-medium text-[#161311]">not</strong> load third-party cross-site advertising pixels or sell cookie identifiers to ad networks. Should we ever introduce analytics or marketing pixels in the future, this policy and your consent prompt will be updated before activation.
        </p>
      </LegalSection>

      <LegalSection id="manage" title="4. Managing or Withdrawing Consent">
        <p>
          You can update or withdraw your optional personalization consent anytime using the button below, via the <strong>Cookie Preferences</strong> link in the footer, or by clearing cookies and site data directly in your browser settings. Note that blocking strictly essential cookies will prevent sign-in and shopping bag functionality from working properly.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <CookiePreferencesButton className="rounded-md bg-[#161311] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6] transition hover:bg-[#a83823]" />
          <Link
            href="/privacy-policy"
            className="rounded-md border border-[#d6cec2] bg-white px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#161311] hover:border-[#161311]"
          >
            Read Privacy Policy
          </Link>
        </div>
      </LegalSection>
    </LegalLayout>
  );
}
