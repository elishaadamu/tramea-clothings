import type { Metadata } from "next";
import Link from "next/link";
import { LegalLayout, LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Comprehensive terms governing TRAMÉA storefront access, accounts, multi-currency pricing, orders, payments, shipping, returns, reviews, intellectual property, and liability.",
};

const SECTIONS = [
  { id: "entity", title: "1. Scope & Business Identity" },
  { id: "accounts", title: "2. Eligibility & Account Security" },
  { id: "products", title: "3. Products, Materials & Imagery" },
  { id: "pricing", title: "4. Pricing, Multi-Currency & Taxes" },
  { id: "promos", title: "5. Promotional Codes & Offers" },
  { id: "orders", title: "6. Orders, Acceptance & Cancellation" },
  { id: "payments", title: "7. Payments, Verification & Chargebacks" },
  { id: "shipping", title: "8. Fulfilment, Customs & Risk of Loss" },
  { id: "returns", title: "9. Returns, Exchanges & Refunds" },
  { id: "reviews", title: "10. Verified Reviews & User Content" },
  { id: "ip", title: "11. Intellectual Property" },
  { id: "prohibited", title: "12. Prohibited Conduct" },
  { id: "liability", title: "13. Warranties & Limitation of Liability" },
  { id: "force-majeure", title: "14. Force Majeure & Severability" },
  { id: "law", title: "15. Governing Law, Disputes & Changes" },
];

export default function TermsPage() {
  return (
    <LegalLayout
      eyebrow="Legal Terms"
      title="Terms & Conditions"
      activeHref="/terms"
      sections={SECTIONS}
      summary="These Terms & Conditions form a binding agreement between you and TRAMÉA governing your browsing of this website, creation of a client account, submission of orders, use of promotional codes, and posting of verified reviews. By accessing or purchasing from TRAMÉA, you agree to be bound by these terms and all linked policies."
    >
      <LegalSection id="entity" title="1. Scope & Business Identity">
        <p>
          This storefront operates under the brand <strong className="font-medium text-[#161311]">TRAMÉA</strong>, a business name registered as <strong className="font-medium text-[#161311]">TRAMEA CLOTHINGS BUSINESSES</strong> with the Corporate Affairs Commission (CAC) of the Federal Republic of Nigeria under the Companies and Allied Matters Act 2020, Business Name Registration No. <span className="font-mono text-xs text-[#161311]">10096488</span> (nature of business: Fashion Boutique), with principal place of business at <strong className="font-medium text-[#161311]">8, New Layout, Bassa, Plateau State, Nigeria</strong>.
        </p>
        <p>
          All client communications regarding these terms may be directed to{" "}
          <a href="mailto:shop.trameaclothings@gmail.com" className="font-mono text-xs text-[#161311] underline underline-offset-2 hover:text-[#a83823]">shop.trameaclothings@gmail.com</a>.
        </p>
      </LegalSection>

      <LegalSection id="accounts" title="2. Eligibility & Account Security">
        <p>
          To place an order, you must be at least 18 years old (or the age of majority in your jurisdiction) and legally capable of entering into binding contracts. You agree to provide accurate, current, and complete contact, billing, and shipping details.
        </p>
        <p>
          You are responsible for safeguarding your account password and email verification codes (OTP) and for all activity conducted under your account. Notify us immediately if you suspect unauthorized access. We reserve the right to suspend or close accounts associated with fraud, abuse, or policy violations.
        </p>
      </LegalSection>

      <LegalSection id="products" title="3. Products, Materials & Imagery">
        <p>
          TRAMÉA curates women&apos;s ready-to-wear, lingerie and intimates, unprocessed virgin human hair extensions and wigs, jewelry, and fashion accessories. We take reasonable care to display garments, shades, finishes, and textures accurately; however, colour appearance varies by monitor, lighting, and individual dye lots.
        </p>
        <p>
          Measurements shown in our Size &amp; Fit Guides are indicative guidelines. Virgin human hair lengths are measured stretched straight; wavy and curly textures appear shorter when unstretched. Jewelry plating and delicate fabrics require gentle care to maintain lustre.
        </p>
      </LegalSection>

      <LegalSection id="pricing" title="4. Pricing, Multi-Currency & Taxes">
        <p>
          For browsing convenience, TRAMÉA may detect your approximate country from network edge headers and display estimated prices in a supported local currency (such as USD, NGN, GBP, EUR, CAD, AUD, GHS, ZAR, or AED) using live reference foreign-exchange rates. Display conversions are informational estimates only.
        </p>
        <p>
          Unless explicitly stated otherwise at checkout, <strong className="font-medium text-[#161311]">final order settlement is anchored in USD</strong>. Your bank or card issuer may apply foreign-exchange conversion fees or differing settlement rates.
        </p>
        <p>
          We make every effort to ensure pricing accuracy, but errors may occur. If an item is listed at an obviously incorrect price due to typographical or feed error, we reserve the right to cancel the affected order prior to dispatch and issue a full refund of any verified payment received.
        </p>
      </LegalSection>

      <LegalSection id="promos" title="5. Promotional Codes & Offers">
        <p>
          Discount codes are subject to stated validity windows, minimum spend requirements, usage caps, and category exclusions. Unless specified otherwise, only one promotional code may be applied per order, codes cannot be applied retroactively to completed orders, and codes have no cash value.
        </p>
        <p>
          We may withdraw, amend, or cancel any promotional offer where we reasonably suspect duplicate-account misuse, scraping, or unauthorized distribution.
        </p>
      </LegalSection>

      <LegalSection id="orders" title="6. Orders, Acceptance & Cancellation">
        <p>
          Adding items to your shopping bag does not reserve inventory. Placing an order at checkout constitutes an offer to purchase. A binding contract is formed only when: (a) payment has been verified server-side, (b) stock availability is confirmed, and (c) TRAMÉA sends an order confirmation with a unique reference number (e.g., <span className="font-mono text-xs">ORD-10001</span>).
        </p>
        <p>
          We may refuse or cancel any order before dispatch for reasons including insufficient stock, payment verification failure, suspected fraud, incomplete or unserviceable shipping addresses, or export restrictions. Any verified payment collected for a cancelled order will be refunded promptly to the original payment method.
        </p>
        <p>
          If you wish to cancel an order, contact us as soon as possible. Cancellations can only be guaranteed prior to fulfilment dispatch; dispatched orders follow our{" "}
          <Link href="/returns-policy" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
            Returns &amp; Refunds Policy
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection id="payments" title="7. Payments, Verification & Chargebacks">
        <p>
          All payment transactions are verified server-side before an order moves to processing. Browser-side redirects alone never confirm payment. TRAMÉA <strong className="font-medium text-[#161311]">does not store raw payment card numbers or CVV codes</strong> on its servers.
        </p>
        <p>
          In sandbox/demo mode, no real money is debited and no physical merchandise is dispatched. When live payment gateways (such as Paystack or Flutterwave) are authorized and enabled, transactions will be governed additionally by those providers&apos; terms and fraud-screening checks.
        </p>
        <p>
          Before initiating a bank chargeback on a completed order, please contact concierge so we can investigate and resolve missing, damaged, or disputed deliveries directly.
        </p>
      </LegalSection>

      <LegalSection id="shipping" title="8. Fulfilment, Customs & Risk of Loss">
        <p>
          Orders may be fulfilled directly or through vetted logistics and fulfilment partners to deliver worldwide efficiently. Delivery timeframes stated on the site are good-faith estimates rather than guaranteed deadlines; see our{" "}
          <Link href="/shipping-policy" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
            Shipping &amp; Delivery Policy
          </Link>{" "}
          for transit tiers and regional windows.
        </p>
        <p>
          International parcels may incur destination VAT, sales tax, customs clearance fees, or import duties charged by local authorities upon arrival. Unless expressly collected at checkout as duties-paid, those charges are the recipient&apos;s responsibility. Risk of loss transfers upon confirmed carrier delivery to the address provided at checkout.
        </p>
      </LegalSection>

      <LegalSection id="returns" title="9. Returns, Exchanges & Refunds">
        <p>
          Returns and exchanges on eligible items are accepted within 14 calendar days of confirmed delivery in accordance with our{" "}
          <Link href="/returns-policy" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
            Returns &amp; Refunds Policy
          </Link>
          . For hygiene and safety reasons, sealed lingerie/intimates whose hygiene seal has been broken and human hair extensions/wigs that have been washed, dyed, brushed, styled, or had lace cut cannot be returned unless defective upon arrival.
        </p>
      </LegalSection>

      <LegalSection id="reviews" title="10. Verified Reviews & User Content">
        <p>
          To protect authenticity, product reviews are restricted to verified purchasers who have completed an eligible order for the piece. By submitting a review, you confirm it reflects your genuine experience and contains no unlawful, defamatory, deceptive, infringing, or sexually explicit material.
        </p>
        <p>
          You grant TRAMÉA a non-exclusive, royalty-free, worldwide license to display, format, and publish submitted review text and ratings across our storefront and marketing channels. We reserve the right to moderate or remove reviews that violate these standards.
        </p>
      </LegalSection>

      <LegalSection id="ip" title="11. Intellectual Property">
        <p>
          The TRAMÉA name, logo mark, Miterline platform branding, original copy, editorial layouts, icons, and site design are protected by copyright, trademark, and related intellectual property laws. You may not copy, reproduce, resell, mirror, or commercially exploit any portion of the storefront without prior written authorization.
        </p>
      </LegalSection>

      <LegalSection id="prohibited" title="12. Prohibited Conduct">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Attempting to bypass authentication, access other customers&apos; orders, or probe server vulnerabilities.</li>
          <li>Automated scraping, excessive API requests, or interference with site availability or checkout integrity.</li>
          <li>Submitting fraudulent orders, stolen payment instruments, fabricated reviews, or abusive promotional claims.</li>
          <li>Using the storefront for any unlawful purpose under applicable local or international law.</li>
        </ul>
      </LegalSection>

      <LegalSection id="liability" title="13. Warranties & Limitation of Liability">
        <p>
          Except for mandatory consumer warranties that cannot legally be excluded in your country, the storefront and its contents are provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. We do not warrant uninterrupted, error-free, or virus-free operation.
        </p>
        <p>
          To the fullest extent permitted by applicable law, TRAMÉA shall not be liable for indirect, incidental, consequential, or punitive damages, including lost profits or data loss. Where liability cannot be excluded, our total aggregate liability relating to a specific order shall not exceed the total amount actually paid by you for that order. Nothing in these terms limits liability for death or personal injury caused by negligence, fraud, or any mandatory statutory consumer rights.
        </p>
      </LegalSection>

      <LegalSection id="force-majeure" title="14. Force Majeure & Severability">
        <p>
          TRAMÉA is not responsible for delays or failure to perform caused by events beyond reasonable control, including severe weather, natural disasters, strikes, carrier disruptions, customs backlogs, telecommunications outages, pandemics, or governmental restrictions.
        </p>
        <p>
          If any clause of these terms is found unenforceable by a competent court, the remaining provisions continue in full force and effect. Failure to enforce a right does not waive future enforcement of that right.
        </p>
      </LegalSection>

      <LegalSection id="law" title="15. Governing Law, Disputes & Changes">
        <p>
          These terms are governed by the laws of the <strong className="font-medium text-[#161311]">Federal Republic of Nigeria</strong>, without prejudice to any mandatory consumer protection laws applicable in your country of residence. Disputes that cannot be resolved amicably through client concierge shall be submitted to the competent courts of <strong className="font-medium text-[#161311]">Plateau State, Nigeria</strong> unless local consumer law requires otherwise.
        </p>
        <p>
          We may update these Terms &amp; Conditions periodically to reflect operational, regulatory, or service changes. The &ldquo;Last updated&rdquo; date indicates the latest revision; continued use after updates constitutes acceptance of the revised terms.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
