"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Heart, LogOut, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { TrameaIcon } from "@tramea/ui";
import { authClient } from "@/lib/auth-client";
import { useCart } from "./cart-provider";
import { useCurrency } from "./currency-provider";
import { useWishlist } from "./wishlist-provider";
import { PriceSkeleton, Skeleton } from "./skeleton";

interface LiveSearchItem {
  id: string;
  slug: string;
  title: string;
  categoryName: string;
  basePrice: string;
  maxPrice: string | null;
  currency: string;
  primaryImage: string;
  inStock: boolean;
}

const NAV_LINKS = [
  { href: "/shop", label: "Shop All" },
  { href: "/category/womens-clothing", label: "Clothing" },
  { href: "/category/lingerie-underwear", label: "Lingerie" },
  { href: "/category/hair-extensions", label: "Hair & Wigs" },
  { href: "/category/jewelry", label: "Jewelry" },
  { href: "/category/accessories", label: "Accessories" },
];

export function StoreHeader() {
  const { cart, setDrawerOpen, showToast } = useCart();
  const { formatRange, currency, refreshing } = useCurrency();
  const { count: wishlistCount } = useWishlist();
  const { data: session } = authClient.useSession();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<LiveSearchItem[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    setSearchLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          total?: number;
          items?: LiveSearchItem[];
        };
        setSearchResults(data.items ?? []);
        setSearchTotal(data.total ?? 0);
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          setSearchResults([]);
          setSearchTotal(0);
        }
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchOpen(false);
    setMobileOpen(false);
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await authClient.signOut();
      setMobileOpen(false);
      showToast("You have been signed out");
      router.push("/");
      router.refresh();
    } catch {
      showToast("Could not sign out right now");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <>
    <header className="sticky top-0 z-40 w-full border-b border-[#d6cec2] bg-[#f7f4ef]">
      {/* Main Nav */}
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-2 px-4 sm:h-18 sm:px-6 lg:px-10">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => {
              setMobileOpen((v) => {
                if (!v) setSearchOpen(false);
                return !v;
              });
            }}
            className="p-1.5 text-[#161311] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label="TRAMÉA Home">
            <TrameaIcon className="h-6 w-6 sm:h-7 sm:w-7" />
            <span className="font-serif text-[20px] font-normal tracking-[0.16em] text-[#161311] sm:text-[25px] sm:tracking-[0.2em]">
              TRAMÉA
            </span>
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[11px] font-normal uppercase tracking-[0.18em] text-[#161311]/85 transition hover:text-[#a83823]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          <button
            type="button"
            aria-label="Search catalog"
            onClick={() => setSearchOpen((v) => !v)}
            className="p-1.5 text-[#161311] transition hover:text-[#a83823]"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
          <Link
            href="/wishlist"
            aria-label={
              wishlistCount > 0 ? `Wishlist, ${wishlistCount} saved items` : "Wishlist"
            }
            className="relative hidden items-center gap-1.5 p-1.5 text-[#161311] transition hover:text-[#a83823] sm:inline-flex"
          >
            <Heart
              className="h-[18px] w-[18px]"
              strokeWidth={1.6}
              fill={wishlistCount > 0 ? "#a83823" : "none"}
              stroke={wishlistCount > 0 ? "#a83823" : "currentColor"}
            />
            {wishlistCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center bg-[#a83823] px-1 font-mono text-[10px] font-semibold text-[#f7f4ef]">
                {wishlistCount}
              </span>
            )}
          </Link>
          <Link
            href="/account"
            aria-label="Customer account"
            className="p-1.5 text-[#161311] transition hover:text-[#a83823]"
          >
            <User className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </Link>
          <button
            type="button"
            aria-label={`Open shopping bag, ${cart.itemCount} items`}
            onClick={() => setDrawerOpen(true)}
            className="relative inline-flex items-center gap-1.5 p-1.5 text-[#161311] transition hover:text-[#a83823]"
          >
            <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.6} />
            {cart.itemCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center bg-[#a83823] px-1 font-mono text-[10px] font-semibold text-[#f7f4ef]">
                {cart.itemCount}
              </span>
            )}
          </button>
          {session?.user && (
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleLogout()}
              aria-label="Log out"
              title={`Log out (${session.user.email})`}
              className="hidden items-center gap-1.5 p-1.5 text-[11px] font-normal uppercase tracking-[0.14em] text-[#161311] transition hover:text-[#8b1e24] disabled:opacity-50 sm:inline-flex"
            >
              <LogOut className="h-[17px] w-[17px]" strokeWidth={1.6} />
              <span className="hidden xl:inline">{signingOut ? "Exiting..." : "Log Out"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Live Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#d6cec2] bg-[#ede8df] px-3 py-3 sm:px-4 sm:py-4">
          <div className="mx-auto max-w-2xl">
            <form onSubmit={submitSearch} className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Search className="h-4 w-4 shrink-0 text-[#635a52]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearchOpen(false);
                }}
                placeholder="Search dresses, lingerie, wigs, jewelry..."
                className="min-w-0 flex-1 border-b border-[#161311] bg-transparent py-2 text-sm text-[#161311] placeholder:text-[#635a52] focus:outline-none"
                autoFocus
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="shrink-0 p-1 text-[#635a52] hover:text-[#161311]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                className="shrink-0 bg-[#161311] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823] sm:px-5"
              >
                Search
              </button>
            </form>

            {query.trim().length > 0 && (
              <div className="mt-3 border border-[#d6cec2] bg-[#fbf9f6]">
                {searchLoading && searchResults.length === 0 ? (
                  <div className="divide-y divide-[#ece6dc] px-4 py-1" aria-label="Loading search results">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="flex items-center gap-3 py-2.5">
                        <Skeleton className="h-12 w-10 shrink-0" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-3.5 w-2/3" />
                          <Skeleton className="h-2.5 w-1/3" />
                        </div>
                        <Skeleton className="h-3.5 w-14 shrink-0" />
                      </div>
                    ))}
                  </div>
                ) : searchResults.length === 0 ? (
                  <p className="px-4 py-4 text-xs text-[#635a52]">
                    No pieces found for &ldquo;{query.trim()}&rdquo;.
                  </p>
                ) : (
                  <>
                    <ul className="max-h-80 divide-y divide-[#ddd7ce] overflow-y-auto">
                      {searchResults.map((item) => (
                        <li key={item.id}>
                          <Link
                            href={`/product/${item.slug}`}
                            onClick={() => {
                              setSearchOpen(false);
                              setMobileOpen(false);
                            }}
                            className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-[#ede8df]"
                          >
                            <div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden border border-[#d6cec2] bg-white p-0.5">
                              <img
                                src={item.primaryImage}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-[#161311]">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[#635a52]">
                                {item.categoryName}
                                {!item.inStock && (
                                  <span className="ml-2 font-medium text-[#8b1e24]">
                                    Out of stock
                                  </span>
                                )}
                              </p>
                            </div>
                            {(() => {
                              const formatted = formatRange(item.basePrice, item.maxPrice, item.currency);
                              if (formatted === null || (currency !== item.currency.toUpperCase() && refreshing)) {
                                return <PriceSkeleton widthClass="w-16" />;
                              }
                              return (
                                <span className="shrink-0 text-xs font-normal tabular-nums text-[#161311]">
                                  {formatted}
                                </span>
                              );
                            })()}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center justify-between border-t border-[#d6cec2] bg-[#f7f4ef] px-4 py-2.5 text-[11px]">
                      <span className="text-[#635a52]">
                        {searchLoading ? "Updating..." : `${searchTotal} match${searchTotal === 1 ? "" : "es"}`}
                      </span>
                      <Link
                        href={`/search?q=${encodeURIComponent(query.trim())}`}
                        onClick={() => {
                          setSearchOpen(false);
                          setMobileOpen(false);
                        }}
                        className="inline-flex items-center gap-1 font-semibold uppercase tracking-[0.12em] text-[#a83823] hover:underline"
                      >
                        View all results <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </header>

      {/* Mobile Side Drawer Backdrop */}
      <button
        type="button"
        aria-label="Close navigation menu"
        tabIndex={mobileOpen ? 0 : -1}
        aria-hidden={!mobileOpen}
        onClick={() => setMobileOpen(false)}
        className={`fixed inset-0 z-50 bg-[#161311]/55 backdrop-blur-[2px] transition-[opacity,visibility] duration-300 ease-out lg:hidden ${
          mobileOpen ? "visible opacity-100" : "invisible pointer-events-none opacity-0"
        }`}
      />

      {/* Mobile Left-Side Slide-Over Drawer */}
      <aside
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        aria-hidden={!mobileOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-[82vw] max-w-[320px] flex-col border-r border-[#d6cec2] bg-[#f7f4ef] shadow-2xl transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden ${
          mobileOpen ? "visible translate-x-0" : "invisible pointer-events-none -translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#d6cec2] px-5 py-4">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
            aria-label="TRAMÉA Home"
          >
            <TrameaIcon className="h-6 w-6" />
            <span className="font-serif text-xl font-normal tracking-[0.2em] text-[#161311]">
              TRAMÉA
            </span>
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-[#161311] transition hover:text-[#a83823]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-5 py-4">
          <ul className="divide-y divide-[#ece6dc]">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between py-3.5 text-sm font-medium uppercase tracking-[0.14em] text-[#161311] transition hover:text-[#a83823]"
                >
                  <span>{link.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#8e6e3f]" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-4 border-t border-[#d6cec2] bg-[#ede8df]/60 px-5 py-5">
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#635a52]">
            <Link
              href="/wishlist"
              onClick={() => setMobileOpen(false)}
              className="transition hover:text-[#161311]"
            >
              {wishlistCount > 0 ? `Wishlist (${wishlistCount})` : "Wishlist"}
            </Link>
            <Link
              href="/track"
              onClick={() => setMobileOpen(false)}
              className="transition hover:text-[#161311]"
            >
              Track Order
            </Link>
            <Link
              href="/account"
              onClick={() => setMobileOpen(false)}
              className="transition hover:text-[#161311]"
            >
              Account
            </Link>
          </div>
          {session?.user && (
            <div className="flex items-center justify-between gap-3 border-t border-[#d6cec2] pt-3.5">
              <span className="min-w-0 truncate text-[11px] font-light text-[#635a52]">
                {session.user.email}
              </span>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                className="inline-flex shrink-0 items-center gap-1.5 border border-[#b5aa9a] bg-white px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#161311] transition hover:border-[#8b1e24] hover:text-[#8b1e24] disabled:opacity-50"
              >
                <LogOut className="h-3 w-3" strokeWidth={1.6} />
                {signingOut ? "Exiting..." : "Log Out"}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
