import React from "react";
import Link from "next/link";
import { db } from "@tramea/database";
import { CUSTOMER_FACING_STATUS_LABELS, formatMoney } from "@tramea/shared";
import { requireCustomerPage } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";
import { AccountCurrencyPanel } from "@/components/account-currency-panel";
import { NewsletterPreferenceCard } from "@/components/newsletter-preference-card";
import { PersonalizedShelf } from "@/components/personalized-shelf";

export const dynamic = "force-dynamic";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export default async function AccountDashboardPage() {
  const session = await requireCustomerPage("/login?next=/account");

  const [userRecord, orders, addressCount, defaultAddress, wishlist] = await Promise.all([
    db.user.findUnique({
      where: { id: session.userId },
      select: { name: true, email: true, phone: true, image: true, emailVerified: true, createdAt: true },
    }),
    db.order.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: "desc" },
      include: { items: true, shipments: { take: 1 } },
    }),
    db.address.count({ where: { userId: session.userId } }),
    db.address.findFirst({
      where: { userId: session.userId },
      orderBy: [{ isDefaultShipping: "desc" }, { createdAt: "desc" }],
    }),
    db.wishlist.findUnique({
      where: { userId: session.userId },
      include: { _count: { select: { items: true } } },
    }),
  ]);

  const displayName = userRecord?.name ?? session.name;
  const avatarUrl = userRecord?.image ?? null;

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-14 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-5 border-b border-[#d6cec2] pb-6">
        <div className="flex items-center gap-4">
          <Link
            href="/account/profile"
            aria-label="Update profile photo"
            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-[#161311] bg-[#161311] text-base font-semibold tracking-[0.12em] text-[#f7f4ef] transition hover:border-[#a83823]"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{getInitials(displayName)}</span>
            )}
          </Link>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">
              Client Account
              {userRecord?.createdAt
                ? ` · Since ${new Date(userRecord.createdAt).getFullYear()}`
                : ""}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-medium sm:text-4xl">
              Welcome, {displayName}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-xs text-[#635a52]">
              <span>{userRecord?.email ?? session.email}</span>
              {userRecord?.emailVerified ? (
                <span className="bg-[#efeae1] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#2b241d]">
                  Verified
                </span>
              ) : (
                <Link
                  href={`/verify-email?email=${encodeURIComponent(userRecord?.email ?? session.email)}`}
                  className="bg-[#f5ebdc] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#7c4f0b] underline hover:text-[#161311]"
                >
                  Verify Email
                </Link>
              )}
              {userRecord?.phone ? <span>· {userRecord.phone}</span> : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {session.isAdmin && (
            <Link
              href="/admin"
              className="bg-[#161311] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823]"
            >
              Open Miterline Admin
            </Link>
          )}
          <SignOutButton />
        </div>
      </div>

      {/* Quick Sub-Nav */}
      <nav className="mt-6 flex flex-wrap gap-3 text-xs font-semibold uppercase tracking-[0.12em]">
        <Link href="/account" className="bg-[#161311] px-4 py-2 text-[#f7f4ef]">
          Overview &amp; Orders
        </Link>
        <Link href="/account/profile" className="border border-[#d6cec2] bg-white px-4 py-2 hover:border-[#161311]">
          Profile, Photo &amp; Security
        </Link>
        <Link href="/account/addresses" className="border border-[#d6cec2] bg-white px-4 py-2 hover:border-[#161311]">
          Addresses ({addressCount})
        </Link>
        <Link href="/wishlist" className="border border-[#d6cec2] bg-white px-4 py-2 hover:border-[#161311]">
          Wishlist ({wishlist?._count.items ?? 0})
        </Link>
        <Link href="/track" className="border border-[#d6cec2] bg-white px-4 py-2 hover:border-[#161311]">
          Track Order
        </Link>
      </nav>

      {/* Metrics & Default Address */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-[#d6cec2] bg-white p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#635a52]">Orders Placed</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums">{orders.length}</p>
        </div>
        <div className="border border-[#d6cec2] bg-white p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#635a52]">Saved Addresses</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums">{addressCount}</p>
        </div>
        <div className="border border-[#d6cec2] bg-white p-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#635a52]">Wishlist Pieces</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums">
            {wishlist?._count.items ?? 0}
          </p>
        </div>
        <div className="flex flex-col justify-between border border-[#d6cec2] bg-white p-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#635a52]">Default Address</p>
            {defaultAddress ? (
              <p className="mt-2 text-xs leading-snug text-[#161311]">
                <strong>{defaultAddress.label}:</strong> {defaultAddress.line1}, {defaultAddress.city},{" "}
                {defaultAddress.country}
              </p>
            ) : (
              <p className="mt-2 text-xs text-[#635a52]">Not set yet</p>
            )}
          </div>
          <Link
            href="/account/addresses"
            className="mt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a83823] hover:underline"
          >
            {defaultAddress ? "Update Address" : "Add Address"}
          </Link>
        </div>
      </div>

      {/* Currency & Live FX Preferences */}
      <div className="mt-10 space-y-6">
        <AccountCurrencyPanel />
        <NewsletterPreferenceCard />
      </div>

      {/* Order History */}
      <section className="mt-10">
        <h2 className="font-serif text-2xl font-medium">Order History</h2>
        {orders.length === 0 ? (
          <div className="mt-4 border border-[#d6cec2] bg-white p-10 text-center text-sm text-[#635a52]">
            No orders yet.{" "}
            <Link href="/shop" className="font-semibold text-[#161311] underline">
              Start shopping
            </Link>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto border border-[#d6cec2] bg-white">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#d6cec2] bg-[#ede8df] uppercase tracking-[0.12em] text-[#635a52]">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d6cec2]">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-4 font-mono font-semibold">{o.orderNumber}</td>
                    <td className="px-4 py-4 text-[#635a52]">
                      {new Date(o.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-4">{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td className="px-4 py-4">
                      <span className="bg-[#ede8df] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em]">
                        {CUSTOMER_FACING_STATUS_LABELS[o.status]}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right font-mono font-semibold tabular-nums">
                      {formatMoney(o.totalAmount.toString(), o.currency)}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <Link
                        href={`/account/orders/${o.orderNumber}`}
                        className="font-semibold text-[#a83823] hover:underline"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-12">
        <PersonalizedShelf
          eyebrow="Picked For You"
          heading="Pieces You Recently Explored"
          limit={4}
          compact
          surfaceClassName="border-t border-[#e5ded3] bg-transparent"
        />
      </div>
    </div>
  );
}
