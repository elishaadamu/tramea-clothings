"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, MapPin, Plus, ShieldAlert } from "lucide-react";
import {
  addMoney,
  calculateOrderTax,
  formatMoney,
  subtractMoney,
  SUPPORTED_COUNTRIES,
} from "@tramea/shared";
import { useCart } from "@/components/cart-provider";
import { useCurrency } from "@/components/currency-provider";
import { PriceSkeleton, Skeleton } from "@/components/skeleton";

interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string | null;
  country: string;
  isDefaultShipping: boolean;
}

export default function CheckoutPage() {
  const { cart, refreshCart } = useCart();
  const { currency, format, refreshing } = useCurrency();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [loadingAccount, setLoadingAccount] = useState(true);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("NEW");
  const [saveAddress, setSaveAddress] = useState(true);

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [countrySelect, setCountrySelect] = useState("Nigeria");
  const [customCountry, setCustomCountry] = useState("");

  const [shippingMethod, setShippingMethod] = useState<"STANDARD" | "EXPRESS">("STANDARD");
  const [paymentProvider, setPaymentProvider] = useState<"DEMO_SANDBOX" | "PAYSTACK" | "FLUTTERWAVE">("DEMO_SANDBOX");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: string } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const idempotencyKey = useMemo(
    () => `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    []
  );

  function applySavedAddress(addr: SavedAddress) {
    setSelectedAddressId(addr.id);
    setCustomerName((prev) => addr.recipientName || prev);
    setCustomerPhone((prev) => addr.phone || prev);
    setLine1(addr.line1);
    setLine2(addr.line2 ?? "");
    setCity(addr.city);
    setState(addr.state);
    setPostalCode(addr.postalCode ?? "");
    const known = SUPPORTED_COUNTRIES.some(
      (c) => c.name.toLowerCase() === addr.country.trim().toLowerCase()
    );
    if (known) {
      const match = SUPPORTED_COUNTRIES.find(
        (c) => c.name.toLowerCase() === addr.country.trim().toLowerCase()
      )!;
      setCountrySelect(match.name);
      setCustomCountry("");
    } else {
      setCountrySelect("OTHER");
      setCustomCountry(addr.country);
    }
  }

  useEffect(() => {
    void (async () => {
      try {
        const [profRes, addrRes] = await Promise.all([
          fetch("/api/account/profile"),
          fetch("/api/account/addresses"),
        ]);
        if (profRes.ok) {
          const pData = (await profRes.json()) as {
            user?: { name?: string; email?: string; phone?: string | null };
          };
          if (pData.user) {
            setSignedIn(true);
            setCustomerName((prev) => prev || pData.user?.name || "");
            setCustomerEmail((prev) => prev || pData.user?.email || "");
            setCustomerPhone((prev) => prev || pData.user?.phone || "");
          }
        }
        if (addrRes.ok) {
          const aData = (await addrRes.json()) as { addresses?: SavedAddress[] };
          const list = aData.addresses ?? [];
          setSavedAddresses(list);
          if (list.length > 0) {
            const def = list.find((a) => a.isDefaultShipping) ?? list[0]!;
            applySavedAddress(def);
          }
        }
      } catch {
        // Guest checkout remains available
      } finally {
        setLoadingAccount(false);
      }
    })();
  }, []);

  const effectiveCountry = countrySelect === "OTHER" ? customCountry.trim() : countrySelect;

  const discountAmt = appliedCoupon?.discount ?? "0.00";
  const shippingAmt =
    shippingMethod === "EXPRESS" ? "28.00" : Number(cart.subtotal) >= 180 ? "0.00" : "12.00";
  const afterDiscount = subtractMoney(cart.subtotal, discountAmt);
  const safeSub = Number(afterDiscount) > 0 ? afterDiscount : "0.00";
  const taxInfo = calculateOrderTax(effectiveCountry, safeSub, "7.50");
  const totalAmt = addMoney(safeSub, shippingAmt, taxInfo.taxAmount);

  async function applyCoupon() {
    setCouponMsg(null);
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponInput, subtotal: cart.subtotal }),
    });
    const data = (await res.json()) as { code?: string; discount?: string; error?: string };
    if (!res.ok) {
      setAppliedCoupon(null);
      setCouponMsg(data.error ?? "Invalid code");
    } else if (data.code && data.discount) {
      setAppliedCoupon({ code: data.code, discount: data.discount });
      setCouponMsg(`Applied ${data.code} (-${format(data.discount, "USD")})`);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveCountry) {
      setError("Please select or enter a delivery country.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress: { line1, line2, city, state, postalCode, country: effectiveCountry },
          shippingMethod,
          paymentProvider,
          couponCode: appliedCoupon?.code ?? "",
          notes,
          saveAddress: signedIn && saveAddress,
          idempotencyKey,
        }),
      });
      const data = (await res.json()) as {
        orderNumber?: string;
        paymentReference?: string;
        provider?: string;
        authorizationUrl?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not complete checkout.");
        return;
      }
      await refreshCart();
      if (data.provider === "DEMO_SANDBOX" && data.paymentReference && data.orderNumber) {
        router.push(
          `/checkout/confirm?order=${encodeURIComponent(data.orderNumber)}&reference=${encodeURIComponent(
            data.paymentReference
          )}&provider=DEMO_SANDBOX`
        );
      } else if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      }
    } catch {
      setError("Network error during checkout.");
    } finally {
      setBusy(false);
    }
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-serif text-4xl font-medium">Nothing to check out yet</h1>
        <p className="mt-3 text-sm text-[#635a52]">Add pieces to your shopping bag before proceeding to payment.</p>
        <Link href="/shop" className="mt-7 inline-block bg-[#161311] px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef]">
          Explore Collection
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-12 lg:px-10">
      <div className="mb-8 flex items-start gap-3 border-l-4 border-[#7c4f0b] bg-[#f5ebdc] px-5 py-3.5 text-xs text-[#7c4f0b]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <strong>SANDBOX / DEMO MODE:</strong> Live payment processing is disabled. Select <em>Demo Sandbox Checkout</em> to test the full server-verified order confirmation and fulfillment flow with zero charge.
        </div>
      </div>

      <h1 className="font-serif text-4xl font-medium">Checkout</h1>

      <form onSubmit={handleSubmit} className="mt-8 grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          {error && (
            <div className="border border-[#8b1e24] bg-[#f3e3e4] px-4 py-3 text-xs text-[#8b1e24]">
              {error}
            </div>
          )}

          <fieldset className="border border-[#d6cec2] bg-white p-6">
            <legend className="px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e542e]">
              1. Client Details
            </legend>
            {!signedIn && (
              <p className="mb-3 text-xs text-[#635a52]">
                Have an account?{" "}
                <Link href="/login?next=/checkout" className="font-semibold text-[#a83823] underline">
                  Sign in
                </Link>{" "}
                to auto-fill and save unlimited delivery addresses.
              </p>
            )}
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-medium">Full Name *</label>
                <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium">Email *</label>
                <input required type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium">Phone *</label>
                <input required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
              </div>
            </div>
          </fieldset>

          <fieldset className="border border-[#d6cec2] bg-white p-6">
            <legend className="px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e542e]">
              2. Delivery Address
            </legend>

            {loadingAccount ? (
              <div className="mb-5 grid gap-2.5 sm:grid-cols-2" aria-label="Loading saved addresses">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : savedAddresses.length > 0 && (
              <div className="mb-5 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#635a52]">
                  Your Saved Addresses
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {savedAddresses.map((addr) => {
                    const active = selectedAddressId === addr.id;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => applySavedAddress(addr)}
                        className={`border p-3 text-left text-xs transition ${
                          active
                            ? "border-[#161311] bg-[#ede8df] ring-1 ring-[#a83823]"
                            : "border-[#d6cec2] bg-white hover:border-[#161311]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-[0.1em] text-[#a83823]">
                            <MapPin className="h-3 w-3" /> {addr.label}
                          </span>
                          {addr.isDefaultShipping && (
                            <span className="bg-[#161311] px-1.5 py-0.5 text-[9px] uppercase text-[#f7f4ef]">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-medium text-[#161311]">{addr.line1}</p>
                        <p className="text-[#635a52]">
                          {addr.city}, {addr.state}, {addr.country}
                        </p>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAddressId("NEW");
                      setLine1("");
                      setLine2("");
                      setCity("");
                      setState("");
                      setPostalCode("");
                    }}
                    className={`flex items-center justify-center gap-1.5 border p-3 text-xs font-semibold uppercase tracking-[0.1em] ${
                      selectedAddressId === "NEW"
                        ? "border-[#161311] bg-[#ede8df]"
                        : "border-dashed border-[#b5aa9a] text-[#635a52] hover:border-[#161311]"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" /> New Address
                  </button>
                </div>
              </div>
            )}

            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-medium">Street Address *</label>
                <input required value={line1} onChange={(e) => setLine1(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium">Apartment / Suite (Optional)</label>
                <input value={line2} onChange={(e) => setLine2(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium">City *</label>
                <input required value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium">State / Region *</label>
                <input required value={state} onChange={(e) => setState(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium">Postal Code</label>
                <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium">Country *</label>
                <select
                  value={countrySelect}
                  onChange={(e) => setCountrySelect(e.target.value)}
                  className="mt-1 w-full border border-[#b5aa9a] bg-white px-3 py-2.5 text-sm"
                >
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  <option value="OTHER">Other Country</option>
                </select>
              </div>
              {countrySelect === "OTHER" && (
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium">Enter Country Name *</label>
                  <input
                    required
                    value={customCountry}
                    onChange={(e) => setCustomCountry(e.target.value)}
                    placeholder="e.g. Sweden, Kenya, Brazil"
                    className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm"
                  />
                </div>
              )}
            </div>

            {signedIn && selectedAddressId === "NEW" && (
              <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs text-[#3f3833]">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                />
                Save this address to my account for faster checkout next time
              </label>
            )}
          </fieldset>

          <fieldset className="border border-[#d6cec2] bg-white p-6">
            <legend className="px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e542e]">
              3. Shipping Option
            </legend>
            <div className="mt-2 space-y-3">
              <label className={`flex cursor-pointer items-center justify-between border p-4 ${shippingMethod === "STANDARD" ? "border-[#161311] bg-[#ede8df]" : "border-[#d6cec2]"}`}>
                <div className="flex items-center gap-3">
                  <input type="radio" checked={shippingMethod === "STANDARD"} onChange={() => setShippingMethod("STANDARD")} />
                  <div>
                    <p className="text-sm font-medium">Standard Tracked Courier</p>
                    <p className="text-xs text-[#635a52]">7–12 business days · Signature matte box</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold">
                  {Number(cart.subtotal) >= 180 ? "FREE" : format("12.00", "USD")}
                </span>
              </label>
              <label className={`flex cursor-pointer items-center justify-between border p-4 ${shippingMethod === "EXPRESS" ? "border-[#161311] bg-[#ede8df]" : "border-[#d6cec2]"}`}>
                <div className="flex items-center gap-3">
                  <input type="radio" checked={shippingMethod === "EXPRESS"} onChange={() => setShippingMethod("EXPRESS")} />
                  <div>
                    <p className="text-sm font-medium">Express Priority Air</p>
                    <p className="text-xs text-[#635a52]">3–5 business days · Priority customs</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold">{format("28.00", "USD")}</span>
              </label>
            </div>
          </fieldset>

          <fieldset className="border border-[#d6cec2] bg-white p-6">
            <legend className="px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e542e]">
              4. Payment Method (Sandbox Only)
            </legend>
            <div className="mt-2 space-y-2.5 text-sm">
              {[
                { key: "DEMO_SANDBOX" as const, label: "Demo Sandbox Checkout", desc: "Server-verified simulated payment (no keys required)" },
                { key: "PAYSTACK" as const, label: "Paystack (Test Mode)", desc: "Requires PAYSTACK_SECRET_KEY=sk_test_... in server .env" },
                { key: "FLUTTERWAVE" as const, label: "Flutterwave (Test Mode)", desc: "Requires FLUTTERWAVE_SECRET_KEY=FLWSECK_TEST-... in server .env" },
              ].map((opt) => (
                <label key={opt.key} className={`flex cursor-pointer items-start gap-3 border p-4 ${paymentProvider === opt.key ? "border-[#161311] bg-[#ede8df]" : "border-[#d6cec2]"}`}>
                  <input type="radio" className="mt-1" checked={paymentProvider === opt.key} onChange={() => setPaymentProvider(opt.key)} />
                  <div>
                    <p className="font-medium">{opt.label}</p>
                    <p className="text-xs text-[#635a52]">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
            <p className="mt-3 border border-[#d6cec2] bg-[#f7f4ef] px-3 py-2 text-[11px] text-[#635a52]">
              <strong>Card security (PCI-DSS):</strong> TRAMÉA never stores raw card numbers or CVVs on our servers. When live Paystack or Flutterwave checkout is activated, returning cards are tokenized securely by the payment provider.
            </p>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery instructions (optional)"
              className="mt-4 w-full border border-[#b5aa9a] px-3 py-2 text-sm"
            />
          </fieldset>
        </div>

        {/* Summary Rail */}
        <aside className="h-fit border border-[#d6cec2] bg-[#ede8df] p-7 lg:col-span-5">
          <h2 className="font-serif text-2xl font-medium">Order Review</h2>
          <ul className="mt-5 space-y-3 border-b border-[#d6cec2] pb-5">
            {cart.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 text-xs">
                <img src={item.imageUrl} alt={item.title} referrerPolicy="no-referrer" className="h-14 w-11 bg-white object-cover" />
                <div className="flex-1">
                  <p className="font-medium text-[#161311]">{item.title}</p>
                  <p className="text-[#635a52]">{item.variantTitle} × {item.quantity}</p>
                </div>
                <span className="font-mono tabular-nums">{format(item.lineTotal, item.currency)}</span>
              </li>
            ))}
          </ul>

          {/* Promo Code */}
          <div className="mt-5">
            <div className="flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo code (e.g. ATELIER10)"
                className="flex-1 border border-[#b5aa9a] bg-white px-3 py-2 text-xs uppercase"
              />
              <button
                type="button"
                onClick={() => void applyCoupon()}
                className="border border-[#161311] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-[#161311] hover:text-[#f7f4ef]"
              >
                Apply
              </button>
            </div>
            {couponMsg && <p className="mt-1.5 text-xs text-[#6e542e]">{couponMsg}</p>}
          </div>

          <div className="mt-5 space-y-2.5 border-t border-[#d6cec2] pt-5 text-sm">
            {(() => {
              const fxWait = currency !== "USD" && refreshing;
              const renderAmt = (val: string, prefix = "") => {
                const f = format(val, "USD");
                if (f === null || fxWait) return <PriceSkeleton widthClass="w-16" />;
                return <span className="tabular-nums font-normal">{prefix}{f}</span>;
              };
              return (
                <>
                  <div className="flex justify-between"><span className="font-light text-[#635a52]">Subtotal</span>{renderAmt(cart.subtotal)}</div>
                  {Number(discountAmt) > 0 && (
                    <div className="flex justify-between text-[#2b241d]"><span>Discount ({appliedCoupon?.code})</span>{renderAmt(discountAmt, "-")}</div>
                  )}
                  <div className="flex justify-between"><span className="font-light text-[#635a52]">Shipping</span>{renderAmt(shippingAmt)}</div>
                  <div className="flex justify-between">
                    <span className="font-light text-[#635a52]">{taxInfo.label}</span>
                    {renderAmt(taxInfo.taxAmount)}
                  </div>
                  <p className="text-[11px] font-light leading-snug text-[#635a52]">{taxInfo.note}</p>
                  <div className="flex justify-between border-t border-[#161311] pt-3 text-base font-medium">
                    <span>Total</span>
                    {renderAmt(totalAmt)}
                  </div>
                </>
              );
            })()}
            {currency !== "USD" && (
              <p className="border border-[#d6cec2] bg-white px-3 py-2 text-[11px] font-light text-[#635a52]">
                Converted using live reference rate for display. Server settlement total in base USD: <strong className="font-medium text-[#161311]">{formatMoney(totalAmt, "USD")}</strong>.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-6 flex w-full items-center justify-center gap-2 bg-[#a83823] py-4 text-xs font-normal uppercase tracking-[0.18em] text-[#f7f4ef] transition hover:bg-[#8c2d1b] disabled:opacity-60"
          >
            <Lock className="h-3.5 w-3.5" />
            {busy ? (
              "Processing..."
            ) : format(totalAmt, "USD") === null || (currency !== "USD" && refreshing) ? (
              <>Complete Test Order · <PriceSkeleton widthClass="w-16 opacity-40" /></>
            ) : (
              `Complete Test Order · ${format(totalAmt, "USD")}`
            )}
          </button>
        </aside>
      </form>
    </div>
  );
}
