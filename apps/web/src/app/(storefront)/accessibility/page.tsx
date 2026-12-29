import type { Metadata } from "next";
import Link from "next/link";
import { LegalLayout, LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Accessibility Statement",
  description:
    "TRAMÉA's ongoing commitment to accessible, inclusive browsing and shopping across desktop and mobile devices.",
};

const SECTIONS = [
  { id: "commitment", title: "1. Our Commitment" },
  { id: "measures", title: "2. Accessibility Measures" },
  { id: "feedback", title: "3. Reporting Barriers & Assistance" },
];

export default function AccessibilityPage() {
  return (
    <LegalLayout
      eyebrow="Inclusion & Standards"
      title="Accessibility Statement"
      activeHref="/accessibility"
      sections={SECTIONS}
      showDraftNotice={false}
      summary="TRAMÉA is committed to making our digital storefront welcoming and usable for all shoppers, including people relying on keyboard navigation, screen readers, zoom magnification, or mobile assistive tools."
    >
      <LegalSection id="commitment" title="1. Our Commitment">
        <p>
          We strive to align our design and engineering practices with the Web Content Accessibility Guidelines (<strong className="font-medium text-[#161311]">WCAG 2.1 Level AA</strong>) as an ongoing standard. Accessibility is a continuous effort, and we welcome feedback wherever improvements are needed.
        </p>
      </LegalSection>

      <LegalSection id="measures" title="2. Accessibility Measures">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Semantic HTML landmarks, headings, button labels, and ARIA attributes across navigation, modals, and forms.</li>
          <li>Keyboard support for menus, product galleries, carousels, drawers, and Escape-key modal dismissal.</li>
          <li>High-contrast solid-colour surfaces designed to avoid low-contrast gradient backgrounds.</li>
          <li>Responsive layouts tested across mobile, tablet, and desktop viewports with clear focus indicators.</li>
          <li>Screen-reader descriptions on interactive controls, icons, and colour swatches.</li>
        </ul>
      </LegalSection>

      <LegalSection id="feedback" title="3. Reporting Barriers & Assistance">
        <p>
          If you experience difficulty viewing any content, placing an order, or navigating a feature with assistive technology, please email{" "}
          <a href="mailto:shop.trameaclothings@gmail.com" className="font-mono text-xs text-[#161311] underline underline-offset-2 hover:text-[#a83823]">shop.trameaclothings@gmail.com</a>{" "}
          or reach us via{" "}
          <Link href="/contact" className="text-[#161311] underline underline-offset-2 hover:text-[#a83823]">
            Contact Concierge
          </Link>{" "}
          with the page URL and a brief description of the issue. We aim to respond within 2 business days.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
