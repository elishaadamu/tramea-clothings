import React from "react";
import Link from "next/link";

export interface LegalNavSection {
  id: string;
  title: string;
}

const POLICY_LINKS = [
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/cookie-policy", label: "Cookie Policy" },
  { href: "/shipping-policy", label: "Shipping & Delivery" },
  { href: "/returns-policy", label: "Returns & Refunds" },
  { href: "/accessibility", label: "Accessibility" },
  { href: "/faq", label: "FAQ & Care" },
];

export function LegalLayout({
  eyebrow = "Legal",
  title,
  lastUpdated = "December 2026",
  summary,
  activeHref,
  sections,
  showDraftNotice = true,
  children,
}: {
  eyebrow?: string;
  title: string;
  lastUpdated?: string;
  summary: string;
  activeHref: string;
  sections: LegalNavSection[];
  showDraftNotice?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-8 text-[11px] font-light text-[#786f66]">
        <Link href="/" className="hover:text-[#161311]">
          Home
        </Link>
        <span className="mx-2">/</span>
        <span className="text-[#161311]">{title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Sticky Left Navigation */}
        <aside className="lg:col-span-4">
          <div className="space-y-6 rounded-xl border border-[#e5ded3] bg-[#fbf9f6] p-6 lg:sticky lg:top-24">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#a83823]">
                {eyebrow}
              </p>
              <h1 className="mt-2 font-serif text-3xl font-normal leading-tight text-[#161311] sm:text-4xl">
                {title}
              </h1>
              <p className="mt-2 text-xs font-light text-[#635a52]">
                Last updated: {lastUpdated}
              </p>
            </div>

            {sections.length > 0 && (
              <nav aria-label="Page sections" className="space-y-1.5 border-t border-[#e5ded3] pt-5 text-xs">
                <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8e6e3f]">
                  On This Page
                </p>
                {sections.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="block py-1 leading-snug text-[#4f4740] transition hover:text-[#a83823]"
                  >
                    {s.title}
                  </a>
                ))}
              </nav>
            )}

            <nav aria-label="All policies" className="space-y-1.5 border-t border-[#e5ded3] pt-5 text-xs">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8e6e3f]">
                All Policies
              </p>
              {POLICY_LINKS.map((link) => {
                const active = link.href === activeHref;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`block rounded px-2 py-1 transition ${
                      active
                        ? "bg-[#161311] text-[#fbf9f6]"
                        : "text-[#4f4740] hover:bg-[#efeae1] hover:text-[#161311]"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main Policy Content */}
        <article className="min-w-0 space-y-6 lg:col-span-8">
          <div className="rounded-xl border border-[#e5ded3] bg-white p-6 text-sm font-light leading-[1.85] text-[#3f3833] sm:p-8">
            <p>{summary}</p>
          </div>

          {showDraftNotice && (
            <div className="rounded-xl border border-[#e2cfb1] bg-[#f5ebdc] p-5 text-xs leading-relaxed text-[#5e3d0c]">
              <strong className="font-medium uppercase tracking-[0.12em]">
                Sandbox &amp; Pre-Launch Legal Notice:
              </strong>{" "}
              This storefront currently operates in sandbox/demo mode with test payments and simulated fulfilment. Bracketed fields such as <code className="font-mono text-[11px]">[Registered Legal Entity Name]</code> represent business registration details to be completed and reviewed by qualified legal counsel prior to enabling live commercial transactions.
            </div>
          )}

          {children}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#dfd7cb] bg-[#f1ede6] p-6 text-xs text-[#4f4740]">
            <span>
              Questions about this policy? Reach our team at{" "}
              <a
                href="mailto:shop.trameaclothings@gmail.com"
                className="font-mono text-[#161311] underline underline-offset-2 hover:text-[#a83823]"
              >
                shop.trameaclothings@gmail.com
              </a>
              .
            </span>
            <Link
              href="/contact"
              className="rounded-md bg-[#161311] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#fbf9f6] transition hover:bg-[#a83823]"
            >
              Contact Concierge
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}

export function LegalSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-xl border border-[#e5ded3] bg-white p-6 sm:p-8"
    >
      <h2 className="font-serif text-2xl font-normal text-[#161311]">{title}</h2>
      <div className="mt-4 space-y-3 text-sm font-light leading-[1.85] text-[#3f3833]">
        {children}
      </div>
    </section>
  );
}
