import type { Metadata } from "next";
import Link from "next/link";
import { Lock, ShieldCheck, EyeOff } from "lucide-react";
import { LegalLayout, LegalSection } from "@/components/legal-layout";
import { CookiePreferencesButton } from "@/components/cookie-consent-banner";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Detailed explanation of how TRAMÉA collects, uses, secures, retains, and deletes personal data, plus international privacy rights.",
};

const SECTIONS = [
  { id: "controller", title: "1. Data Controller & Contact" },
  { id: "collected", title: "2. Personal Data We Collect" },
  { id: "purposes", title: "3. Purposes & Legal Bases" },
  { id: "payments", title: "4. Payment Security" },
  { id: "sharing", title: "5. Sharing & Service Providers" },
  { id: "transfers", title: "6. International Data Transfers" },
  { id: "retention", title: "7. Data Retention Schedule" },
  { id: "security", title: "8. Security Measures" },
  { id: "rights", title: "9. Your Privacy Rights" },
  { id: "children", title: "10. Children's Privacy" },
  { id: "cookies", title: "11. Cookies & Consent" },
  { id: "updates", title: "12. Changes & Complaints" },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout
      eyebrow="Data Protection"
      title="Privacy Policy"
      activeHref="/privacy-policy"
      sections={SECTIONS}
      summary="TRAMÉA respects your privacy and processes personal information transparently, securely, and strictly for the purposes described below. We collect only what is needed to operate your account, fulfil orders, display relevant currency estimates, provide support, and send alerts you explicitly opt into."
    >
      {/* 3 Core Commitments */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Lock,
            title: "Encrypted Sessions",
            text: "Passwords are cryptographically hashed; session cookies are HttpOnly and origin-scoped.",
          },
          {
            icon: ShieldCheck,
            title: "Zero Raw Card Storage",
            text: "Card numbers and CVVs never touch our database. Payments are verified strictly server-side.",
          },
          {
            icon: EyeOff,
            title: "Never Sold or Traded",
            text: "Your email, addresses, orders, and browsing history are never sold to third-party data brokers.",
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

      <LegalSection id="controller" title="1. Data Controller & Contact">
        <p>
          The data controller responsible for personal data collected via this storefront is <strong className="font-medium text-[#161311]">TRAMEA CLOTHINGS BUSINESSES</strong> (CAC Business Name Registration No. <span className="font-mono text-xs text-[#161311]">10096488</span>), trading as <strong className="font-medium text-[#161311]">TRAMÉA</strong>, with principal place of business at <strong className="font-medium text-[#161311]">8, New Layout, Bassa, Plateau State, Nigeria</strong>.
        </p>
        <p>
          For privacy questions, data access requests, or deletion requests, email{" "}
          <a href="mailto:shop.trameaclothings@gmail.com" className="font-mono text-xs text-[#161311] underline underline-offset-2 hover:text-[#a83823]">shop.trameaclothings@gmail.com</a>{" "}
          with the subject line <em>&ldquo;Privacy Request&rdquo;</em>.
        </p>
      </LegalSection>

      <LegalSection id="collected" title="2. Personal Data We Collect">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-medium text-[#161311]">Account &amp; Profile Data:</strong> Name, email address, hashed password, email verification status, optional phone number, and optional profile photo you choose to upload or link.
          </li>
          <li>
            <strong className="font-medium text-[#161311]">Order &amp; Delivery Data:</strong> Recipient name, phone number, saved shipping/billing addresses, selected variants, order history, payment reference IDs (never raw card numbers), tracking events, and refund/return records.
          </li>
          <li>
            <strong className="font-medium text-[#161311]">Communications &amp; Reviews:</strong> Newsletter subscription status, contact form messages, and verified buyer product reviews linked to your order.
          </li>
          <li>
            <strong className="font-medium text-[#161311]">Technical &amp; Regional Display Signals:</strong> Standard server request metadata and network edge country header (e.g., <code className="font-mono text-xs">NG</code>, <code className="font-mono text-xs">GB</code>, <code className="font-mono text-xs">US</code>) used strictly to display estimated prices in your local currency without storing precise GPS location.
          </li>
          <li>
            <strong className="font-medium text-[#161311]">Optional On-Device Browsing History:</strong> Only if permitted by your cookie choice, your browser stores recent product interactions locally (<code className="font-mono text-xs">localStorage</code>) to surface relevant items across pages. This browsing profile stays inside your browser and is not sold to third parties.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="purposes" title="3. Purposes & Legal Bases">
        <p>Depending on your jurisdiction (such as Nigeria&apos;s NDPA, UK/EU GDPR, or comparable laws), we rely on the following legal bases:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li><strong className="font-medium text-[#161311]">Contract Performance:</strong> Creating your account, saving your bag, verifying payment, dispatching orders, providing order tracking, and processing returns or refunds.</li>
          <li><strong className="font-medium text-[#161311]">Consent:</strong> Sending new-arrival newsletter alerts (opt-in only, one-click unsubscribe anytime) and optional personalization/recommendation browser storage.</li>
          <li><strong className="font-medium text-[#161311]">Legitimate Interests:</strong> Preventing fraud, securing accounts, improving product discovery, moderating reviews, and responding to concierge enquiries.</li>
          <li><strong className="font-medium text-[#161311]">Legal Obligation:</strong> Retaining required tax, accounting, payment reconciliation, and consumer-protection records.</li>
        </ul>
      </LegalSection>

      <LegalSection id="payments" title="4. Payment Security">
        <p>
          TRAMÉA never asks for or stores raw card numbers, PINs, or CVV security codes in our database. Payment verification runs strictly server-side using signed webhooks and idempotent transaction records. In the current demo build, checkout operates in sandbox mode with zero real charges.
        </p>
      </LegalSection>

      <LegalSection id="sharing" title="5. Sharing & Service Providers">
        <p>We never sell, rent, or trade your personal data. We share limited, necessary information only with trusted service providers acting under strict confidentiality obligations:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li><strong className="font-medium text-[#161311]">Cloud Hosting &amp; Database Infrastructure:</strong> To host the storefront, encrypted database records, and image storage.</li>
          <li><strong className="font-medium text-[#161311]">Email Delivery (SMTP):</strong> To deliver OTP verification codes, order confirmations, tracking updates, password resets, review requests, and opted-in newsletters.</li>
          <li><strong className="font-medium text-[#161311]">Payment Processors &amp; Couriers:</strong> To verify payments, prevent fraud, and deliver parcels (recipient name, phone, and shipping address only).</li>
          <li><strong className="font-medium text-[#161311]">Public Exchange-Rate Feeds:</strong> Only anonymous server-side currency rate fetches occur; no customer personal data is sent to FX APIs.</li>
          <li><strong className="font-medium text-[#161311]">Legal Authorities:</strong> Only where required by applicable law, subpoena, court order, or to protect safety and prevent fraud.</li>
        </ul>
      </LegalSection>

      <LegalSection id="transfers" title="6. International Data Transfers">
        <p>
          Because our hosting, email infrastructure, and international delivery network span multiple countries, personal data may be processed outside your country of residence. Where required by law, we use appropriate safeguards (such as standard contractual clauses and vetted processors with encrypted transport and storage).
        </p>
      </LegalSection>

      <LegalSection id="retention" title="7. Data Retention Schedule">
        <div className="overflow-x-auto rounded-lg border border-[#e5ded3]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e5ded3] bg-[#f1ede6] text-[10px] uppercase tracking-[0.14em] text-[#635a52]">
              <tr>
                <th className="px-4 py-3 font-medium">Data Category</th>
                <th className="px-4 py-3 font-medium">Retention Period</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece6dc]">
              <tr>
                <td className="px-4 py-3 font-medium text-[#161311]">Active Account &amp; Saved Addresses</td>
                <td className="px-4 py-3">Until you delete your account or request erasure</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#161311]">Orders, Payments &amp; Tax Records</td>
                <td className="px-4 py-3">Up to 7 years (or longer where required by accounting/tax law)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#161311]">Email Verification OTP Codes</td>
                <td className="px-4 py-3">Stored hashed; expire automatically after 15 minutes</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#161311]">Newsletter Subscriptions</td>
                <td className="px-4 py-3">Until you unsubscribe via email link or Account Dashboard</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#161311]">Browser Personalization Storage</td>
                <td className="px-4 py-3">7-day decay; cleared instantly if you reject optional cookies</td>
              </tr>
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection id="security" title="8. Security Measures">
        <p>
          We apply layered technical and organizational safeguards including encrypted HTTPS/TLS transit, salted cryptographic password hashing, HttpOnly scoped session cookies, strict role-based admin authorization, server-side input validation, audit logging, and encrypted credential storage for server integrations.
        </p>
        <p>
          While we follow industry-aligned security practices, no internet transmission or storage system can be guaranteed 100% immune to every risk.
        </p>
      </LegalSection>

      <LegalSection id="rights" title="9. Your Privacy Rights">
        <p>Subject to applicable law in your region (including NDPA, UK/EU GDPR, and US state privacy statutes), you may have the right to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Access a copy of the personal data we hold about you.</li>
          <li>Correct inaccurate or outdated profile and address information.</li>
          <li>Request permanent deletion of your account and non-mandatory personal data.</li>
          <li>Withdraw consent for marketing emails or optional browser personalization at any time.</li>
          <li>Object to or restrict certain processing, or request data portability in a machine-readable format.</li>
          <li>Lodge a complaint with your national data protection authority (for example, the NDPC in Nigeria, the ICO in the UK, or your local EU supervisory authority).</li>
        </ul>
        <p>
          You can manage your profile, addresses, and newsletter preferences directly in your{" "}
          <Link href="/account" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
            Account Dashboard
          </Link>{" "}
          or via{" "}
          <Link href="/unsubscribe" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
            Email Preferences
          </Link>
          . For export or deletion requests, email{" "}
          <a href="mailto:shop.trameaclothings@gmail.com" className="font-mono text-xs text-[#161311] underline underline-offset-2 hover:text-[#a83823]">shop.trameaclothings@gmail.com</a>.
        </p>
      </LegalSection>

      <LegalSection id="children" title="10. Children's Privacy">
        <p>
          TRAMÉA is intended for adults and is not directed at children under 16 (or under 18 where local law requires a higher threshold for online purchases). We do not knowingly collect personal data from children. If you believe a child has submitted personal information, contact us for prompt deletion.
        </p>
      </LegalSection>

      <LegalSection id="cookies" title="11. Cookies & Consent">
        <p>
          We separate strictly essential storage (sign-in session, shopping bag, security, consent choice) from optional personalization storage (on-device recommendations and preferred currency override). Read our full cookie inventory on the{" "}
          <Link href="/cookie-policy" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
            Cookie Policy
          </Link>{" "}
          page or update your choice anytime:
        </p>
        <div className="pt-2">
          <CookiePreferencesButton className="rounded-md border border-[#161311] bg-white px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#161311] transition hover:bg-[#161311] hover:text-[#fbf9f6]" />
        </div>
      </LegalSection>

      <LegalSection id="updates" title="12. Changes & Complaints">
        <p>
          We may update this Privacy Policy as our platform features, fulfilment partners, or regulatory obligations change. Material updates will be reflected by the &ldquo;Last updated&rdquo; date above.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
