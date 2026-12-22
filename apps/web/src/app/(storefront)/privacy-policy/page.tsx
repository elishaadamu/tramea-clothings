import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-16 text-sm leading-relaxed text-[#3f3833] lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">Legal</p>
      <h1 className="font-serif text-4xl font-medium text-[#161311]">Privacy Policy</h1>
      <p>TRAMÉA collects only the personal data required to fulfil orders, maintain your account, provide customer care, and deliver newsletter communications you explicitly request.</p>
      <p>Passwords are stored using strong one-way cryptographic hashing. We never sell customer personal information or payment credentials to third parties. Session cookies are HttpOnly and scoped securely to this origin.</p>
      <p>To request access to or deletion of your account data, contact <span className="font-mono">concierge@tramea.example</span>.</p>
    </div>
  );
}
